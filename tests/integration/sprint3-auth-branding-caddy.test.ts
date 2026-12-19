import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { runMigrationsOnClient } from "../../scripts/db-migrate";
import {
  InProcessEventBus,
  LimaClock,
  asTenantId,
  isErr,
  isOk,
  type ITransactionContext,
  type QueryResultRow,
} from "../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../src/infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../../src/infrastructure/db/pg-socio-unit-of-work";
import type { SqlConnectionPool } from "../../src/infrastructure/db/types";
import { CreateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/create-socio.use-case";
import { SuspendSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/suspend-socio.use-case";
import { CryptoIdGenerator } from "../../src/modules/platform-admin/infrastructure/crypto/crypto-id-generator";
import { PgSocioLifecycleRepository } from "../../src/modules/platform-admin/infrastructure/pg/pg-socio-lifecycle.repository";
import {
  AuthorizeCaddyDomainUseCase,
  ManageCustomDomainsUseCase,
  ResolveTenantByHostUseCase,
  UpdateBrandingUseCase,
} from "../../src/modules/branding-domains/application/use-cases/branding-domains.use-cases";
import {
  LruTenantHostCache,
  PgBrandingRepository,
  PgDomainRepository,
} from "../../src/modules/branding-domains/infrastructure/pg/pg-branding-domains.repository";
import { ChangePasswordUseCase } from "../../src/modules/identity-access/application/use-cases/change-password.use-case";
import { LoginSocioUserUseCase } from "../../src/modules/identity-access/application/use-cases/login-socio-user.use-case";
import { ManageCollaboratorsUseCase } from "../../src/modules/identity-access/application/use-cases/manage-collaborators.use-case";
import {
  PgLoginRateLimiter,
  PgSocioAuthRepository,
} from "../../src/modules/identity-access/infrastructure/pg/pg-socio-auth.repository";

class RoleScopedPool implements SqlConnectionPool {
  constructor(
    private readonly pg: PGlite,
    private readonly role: "app_user" | "platform_admin_db",
  ) {}
  async query<T extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params: readonly unknown[] = [],
  ) {
    return this.withTransaction((tx) => tx.query<T>(sql, params));
  }
  async withTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    return this.pg.transaction(async (rawTx) => {
      await rawTx.query(`SET LOCAL ROLE ${this.role}`);
      return fn({
        async query<R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ) {
          const res = await rawTx.query(sql, [...params]);
          return { rows: res.rows as R[], rowCount: res.affectedRows ?? res.rows.length };
        },
      });
    });
  }
}

describe("Integración Sprint 3 — Auth por Host, Rate Limit, Marca Blanca y Caddy Ask (MQ-05, MQ-13)", () => {
  let pg: PGlite;
  let appPool: SqlConnectionPool;
  let platformPool: SqlConnectionPool;
  let uow: PostgresSocioUnitOfWork;
  let platformAdminId: string;

  before(async () => {
    pg = new PGlite();
    await runMigrationsOnClient(
      async (sql) => { await pg.exec(sql); },
      async <T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) => {
        const res = await pg.query(sql, [...params]);
        return { rows: res.rows as T[] };
      },
    );
    platformAdminId = crypto.randomUUID();
    const hasher = new ScryptPasswordHasher();
    await pg.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, 'Admin', 'admin@gs.local', $2, true)",
      [platformAdminId, await hasher.hash("AdminSuperSeguro2026!")],
    );
    appPool = new RoleScopedPool(pg, "app_user");
    platformPool = new RoleScopedPool(pg, "platform_admin_db");
    uow = new PostgresSocioUnitOfWork(appPool);
  });

  after(async () => {
    await pg.close();
  });

  it("Login por Host, cambio obligatorio de clave, rate limit 10/15m, marca blanca, CNAME y Caddy ask fail-closed", async () => {
    const hasher = new ScryptPasswordHasher();
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T16:00:00.000Z"));
    const idGen = new CryptoIdGenerator();
    const lifecycleRepo = new PgSocioLifecycleRepository(platformPool);
    const cache = new LruTenantHostCache();
    bus.subscribe("SocioSuspended", (e) => cache.invalidateSocio(e.socioId));

    // Provisionar Socio A y Socio B
    const createSocio = new CreateSocioUseCase(lifecycleRepo, hasher, bus, clock, idGen);
    const a = await createSocio.execute({
      nombreComercial: "Empresa Alfa",
      slug: "alfa",
      ownerName: "Carlos",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    const b = await createSocio.execute({
      nombreComercial: "Empresa Beta",
      slug: "beta",
      ownerName: "Lucía",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(a) && isOk(b));
    const alfaId = asTenantId(a.value.socio.id);
    const betaId = asTenantId(b.value.socio.id);
    assert.ok(isOk(alfaId) && isOk(betaId));

    // Login correcto en Alfa; login de usuario Alfa en dominio Beta falla (cross-tenant rejection)
    const authRepo = new PgSocioAuthRepository(uow);
    const rateLimiter = new PgLoginRateLimiter(appPool);
    const loginUc = new LoginSocioUserUseCase(authRepo, hasher, rateLimiter, clock);

    const crossLogin = await loginUc.execute({
      socioId: betaId.value,
      socioSlug: "beta",
      socioStatus: "ACTIVO",
      email: "dueno@alfa",
      password: a.value.temporaryPassword,
    });
    assert.ok(isErr(crossLogin));
    assert.equal(crossLogin.error.httpStatus, 403);

    const okLogin = await loginUc.execute({
      socioId: alfaId.value,
      socioSlug: "alfa",
      socioStatus: "ACTIVO",
      email: "dueno@alfa",
      password: a.value.temporaryPassword,
    });
    assert.ok(isOk(okLogin));
    assert.equal(okLogin.value.user.mustChangePassword, true);

    // Cambio de contraseña temporal
    const changePw = new ChangePasswordUseCase(authRepo, hasher);
    const changed = await changePw.execute({
      socioId: alfaId.value,
      userId: okLogin.value.user.id,
      currentPassword: a.value.temporaryPassword,
      newPassword: "NuevaClaveDefinitiva2026!",
      keepTokenHash: hasher.hashSessionToken(okLogin.value.rawSessionToken),
    });
    assert.ok(isOk(changed));

    // Rate limit 10 intentos fallidos -> intento 11 bloqueado HTTP 429 (RNF-005)
    for (let i = 0; i < 10; i++) {
      const fail = await loginUc.execute({
        socioId: alfaId.value,
        socioSlug: "alfa",
        socioStatus: "ACTIVO",
        email: "dueno@alfa",
        password: "wrong-password",
        clientIp: "10.0.0.5",
      });
      assert.ok(isErr(fail));
      assert.equal(fail.error.httpStatus, 403);
    }
    const eleventh = await loginUc.execute({
      socioId: alfaId.value,
      socioSlug: "alfa",
      socioStatus: "ACTIVO",
      email: "dueno@alfa",
      password: "wrong-password",
      clientIp: "10.0.0.5",
    });
    assert.ok(isErr(eleventh));
    assert.equal(eleventh.error.httpStatus, 429);

    // Crear colaborador con permiso granular
    const collabUc = new ManageCollaboratorsUseCase(authRepo, hasher, () => crypto.randomUUID());
    const collabRes = await collabUc.create({
      actor: okLogin.value.user,
      name: "Colaborador 1",
      email: "colab1@alfa",
      permissions: [{ areaTipo: "COMUN", modulo: "sales", puedeLeer: true, puedeEscribir: true }],
    });
    assert.ok(isOk(collabRes));

    // Marca blanca + invalidación de caché LRU
    const brandingRepo = new PgBrandingRepository(platformPool, uow);
    const resolveHost = new ResolveTenantByHostUseCase(brandingRepo, cache);
    const updateBrand = new UpdateBrandingUseCase(brandingRepo, cache, bus, clock);

    const beforeBrand = await resolveHost.execute("alfa.corporaciongs.com");
    assert.equal(beforeBrand?.brand.colorPrimario, "#1d4ed8");

    const updatedBrand = await updateBrand.execute({
      socioId: alfaId.value,
      nombrePanel: "Grupo Alfa Pro",
      colorPrimario: "#047857",
      colorSecundario: "#064e3b",
      colorAcento: "#0f766e",
      tipografia: "Inter",
      modo: "light",
    });
    assert.ok(isOk(updatedBrand));
    const afterBrand = await resolveHost.execute("alfa.corporaciongs.com");
    assert.equal(afterBrand?.brand.nombrePanel, "Grupo Alfa Pro");
    assert.equal(afterBrand?.brand.colorPrimario, "#047857");

    // Dominio propio + Caddy /api/caddy/ask fail-closed (MQ-05)
    const domainRepo = new PgDomainRepository(platformPool, uow);
    const fakeDns = {
      async pointsToExpectedTarget(host: string) {
        return host === "panel.empresaalfa.com";
      },
    };
    const domainsUc = new ManageCustomDomainsUseCase(domainRepo, fakeDns, () => crypto.randomUUID());
    const caddyAsk = new AuthorizeCaddyDomainUseCase(domainRepo, "admin.corporaciongs.com");

    const regDom = await domainsUc.register(alfaId.value, "panel.empresaalfa.com");
    assert.ok(isOk(regDom));
    // Antes de verificar -> Caddy RECHAZA (false -> 404)
    assert.equal(await caddyAsk.execute("panel.empresaalfa.com"), false);
    assert.equal(await caddyAsk.execute("dominio-ajeno-hacker.com"), false);
    assert.equal(await caddyAsk.execute("admin.corporaciongs.com"), true);

    // Tras verificar DNS -> Caddy AUTORIZA (true -> 200) y resolveHost funciona!
    const verified = await domainsUc.verify({
      socioId: alfaId.value,
      domainId: regDom.value.id,
      expectedCnameTarget: "app.corporaciongs.com",
    });
    assert.ok(isOk(verified) && verified.value.verified === true);
    assert.equal(await caddyAsk.execute("panel.empresaalfa.com"), true);
    const resolvedCustom = await resolveHost.execute("panel.empresaalfa.com");
    assert.equal(resolvedCustom?.socioId, alfaId.value);

    // Suspender socio invalida caché y bloquea login
    const suspendUc = new SuspendSocioUseCase(lifecycleRepo, bus, clock, idGen);
    await suspendUc.execute({ socioId: alfaId.value, platformAdminId, motivo: "Prueba Sprint 3" });
    const afterSuspend = await resolveHost.execute("alfa.corporaciongs.com");
    assert.equal(afterSuspend?.estado, "SUSPENDIDO");
  });
});
