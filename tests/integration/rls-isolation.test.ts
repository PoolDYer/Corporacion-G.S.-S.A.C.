import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { runMigrationsOnClient } from "../../scripts/db-migrate";
import {
  InProcessEventBus,
  LimaClock,
  asAreaId,
  asTenantId,
  isOk,
  type ITransactionContext,
  type QueryResultRow,
} from "../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../src/infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../../src/infrastructure/db/pg-socio-unit-of-work";
import type { SqlConnectionPool } from "../../src/infrastructure/db/types";
import { CreateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/create-socio.use-case";
import { ReactivateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/reactivate-socio.use-case";
import { ResetOwnerPasswordUseCase } from "../../src/modules/platform-admin/application/use-cases/reset-owner-password.use-case";
import { SuspendSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/suspend-socio.use-case";
import { CryptoIdGenerator } from "../../src/modules/platform-admin/infrastructure/crypto/crypto-id-generator";
import { PgSocioLifecycleRepository } from "../../src/modules/platform-admin/infrastructure/pg/pg-socio-lifecycle.repository";

/**
 * Adaptador de PGlite (motor PostgreSQL real embebido) que ejecuta cada consulta
 * y transacción bajo un rol PostgreSQL específico (`SET LOCAL ROLE`) para probar
 * RLS real (`NOBYPASSRLS`) y permisos `GRANT/REVOKE` exactamente como en producción.
 */
class RoleScopedPglitePool implements SqlConnectionPool {
  constructor(
    private readonly pg: PGlite,
    private readonly roleName: "app_user" | "platform_admin_db",
  ) {}

  async query<T extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<{ readonly rows: readonly T[]; readonly rowCount: number }> {
    return this.withTransaction((tx) => tx.query<T>(sql, params));
  }

  async withTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    return this.pg.transaction(async (rawTx) => {
      await rawTx.query(`SET LOCAL ROLE ${this.roleName}`);
      const tx: ITransactionContext = {
        async query<R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ) {
          const res = await rawTx.query(sql, [...params]);
          return {
            rows: res.rows as R[],
            rowCount: res.affectedRows ?? res.rows.length,
          };
        },
      };
      return fn(tx);
    });
  }
}

describe("Integración PostgreSQL Real — RLS Multi-Tenant, Roles y Suspensión (MQ-01, MQ-02, MQ-03)", () => {
  let pg: PGlite;
  let appPool: SqlConnectionPool;
  let platformPool: SqlConnectionPool;
  let uow: PostgresSocioUnitOfWork;
  let lifecycleRepo: PgSocioLifecycleRepository;
  let platformAdminId: string;

  before(async () => {
    pg = new PGlite();
    await runMigrationsOnClient(
      async (sql) => {
        await pg.exec(sql);
      },
      async <T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) => {
        const res = await pg.query(sql, [...params]);
        return { rows: res.rows as T[] };
      },
    );

    // Crear Platform Admin inicial (como migrator/seed)
    platformAdminId = crypto.randomUUID();
    const hasher = new ScryptPasswordHasher();
    const adminHash = await hasher.hash("AdminSuperSeguro2026!");
    await pg.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, $2, $3, $4, true)",
      [platformAdminId, "Admin Plataforma", "admin@plataforma.local", adminHash],
    );

    appPool = new RoleScopedPglitePool(pg, "app_user");
    platformPool = new RoleScopedPglitePool(pg, "platform_admin_db");
    uow = new PostgresSocioUnitOfWork(appPool);
    lifecycleRepo = new PgSocioLifecycleRepository(platformPool);
  });

  after(async () => {
    await pg.close();
  });

  it("MQ-01: app_user (NOBYPASSRLS) aísla 100 % las filas entre Socio A y Socio B y bloquea sin SET LOCAL", async () => {
    const hasher = new ScryptPasswordHasher();
    const bus = new InProcessEventBus();
    const clock = new LimaClock();
    const idGen = new CryptoIdGenerator();
    const createSocio = new CreateSocioUseCase(lifecycleRepo, hasher, bus, clock, idGen);

    const resA = await createSocio.execute({
      nombreComercial: "Socio Alfa S.A.C.",
      slug: "socio-alfa",
      ownerName: "Dueño Alfa",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    const resB = await createSocio.execute({
      nombreComercial: "Socio Beta S.A.C.",
      slug: "socio-beta",
      ownerName: "Dueño Beta",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(resA) && isOk(resB));

    const socioAIdRes = asTenantId(resA.value.socio.id);
    const socioBIdRes = asTenantId(resB.value.socio.id);
    assert.ok(isOk(socioAIdRes) && isOk(socioBIdRes));
    const socioAId = socioAIdRes.value;
    const socioBId = socioBIdRes.value;

    // 1. Verificar áreas independientes y catálogo vacío al inicio (RN-005, RN-006)
    const areasA = await uow.run(socioAId, (tx) =>
      tx.query<{ id: string; tipo: string; proveedor_defecto: string; interes_credito_bps: number }>(
        "SELECT id, tipo, proveedor_defecto, interes_credito_bps FROM area ORDER BY tipo",
      ),
    );
    const areasB = await uow.run(socioBId, (tx) =>
      tx.query<{ id: string; tipo: string }>("SELECT id, tipo FROM area ORDER BY tipo"),
    );
    assert.equal(areasA.rows.length, 2);
    assert.equal(areasB.rows.length, 2);
    const comunA = areasA.rows.find((a) => a.tipo === "COMUN")!;
    const comunB = areasB.rows.find((a) => a.tipo === "COMUN")!;
    assert.equal(comunA.proveedor_defecto, "CORP. G.S. S.A.");
    assert.equal(comunA.interes_credito_bps, 200);

    const initialProdsA = await uow.run(socioAId, (tx) => tx.query("SELECT * FROM producto"));
    assert.equal(initialProdsA.rows.length, 0);

    // 2. Insertar productos propios de cada socio con advisory lock por área
    const prodAId = crypto.randomUUID();
    const prodBId = crypto.randomUUID();
    const areaAIdRes = asAreaId(comunA.id);
    const areaBIdRes = asAreaId(comunB.id);
    assert.ok(isOk(areaAIdRes) && isOk(areaBIdRes));

    await uow.run(
      socioAId,
      (tx) =>
        tx.query(
          "INSERT INTO producto(id, socio_id, area_id, codigo, nombre, stock, precio_venta_pen) VALUES ($1, $2, $3, 'P001', 'Producto Privado Alfa', 20, 5000)",
          [prodAId, socioAId, comunA.id],
        ),
      { areaLockId: areaAIdRes.value },
    );

    await uow.run(
      socioBId,
      (tx) =>
        tx.query(
          "INSERT INTO producto(id, socio_id, area_id, codigo, nombre, stock, precio_venta_pen) VALUES ($1, $2, $3, 'P001', 'Producto Privado Beta', 99, 9900)",
          [prodBId, socioBId, comunB.id],
        ),
      { areaLockId: areaBIdRes.value },
    );

    // 3. Socio A solo ve su propio producto (0 filas de Socio B)
    const visibleToA = await uow.run(socioAId, (tx) =>
      tx.query<{ id: string; nombre: string }>("SELECT id, nombre FROM producto"),
    );
    assert.equal(visibleToA.rows.length, 1);
    assert.equal(visibleToA.rows[0]?.id, prodAId);

    // 4. Socio A intenta actualizar o borrar producto de Socio B -> 0 filas afectadas
    const crossUpdate = await uow.run(socioAId, (tx) =>
      tx.query("UPDATE producto SET stock = 0 WHERE id = $1", [prodBId]),
    );
    assert.equal(crossUpdate.rowCount, 0);

    // 5. Socio A intenta insertar un producto suplantando socio_id de Socio B -> error RLS (42501)
    await assert.rejects(
      () =>
        uow.run(socioAId, (tx) =>
          tx.query(
            "INSERT INTO producto(id, socio_id, area_id, codigo, nombre) VALUES ($1, $2, $3, 'HACK', 'Inyectado')",
            [crypto.randomUUID(), socioBId, comunB.id],
          ),
        ),
      (error: { code?: string }) => error.code === "42501",
    );

    // 6. Consulta directa con app_user SIN SET LOCAL app.socio_id -> 0 filas (fail-closed)
    const withoutContext = await appPool.query("SELECT * FROM producto");
    assert.equal(withoutContext.rows.length, 0);

    // 7. Cambiar parámetro del área de Socio A NO afecta a Socio B (RN-006)
    await uow.run(socioAId, (tx) =>
      tx.query(
        "UPDATE area SET proveedor_defecto = 'OTRO PROV', interes_credito_bps = 350 WHERE id = $1",
        [comunA.id],
      ),
    );
    const checkB = await uow.run(socioBId, (tx) =>
      tx.query<{ proveedor_defecto: string; interes_credito_bps: number }>(
        "SELECT proveedor_defecto, interes_credito_bps FROM area WHERE id = $1",
        [comunB.id],
      ),
    );
    assert.equal(checkB.rows[0]?.proveedor_defecto, "CORP. G.S. S.A.");
    assert.equal(checkB.rows[0]?.interes_credito_bps, 200);
  });

  it("MQ-02: platform_admin_db recibe permission denied (42501) en tablas de negocio (producto)", async () => {
    await assert.rejects(
      () => platformPool.query("SELECT * FROM producto"),
      (error: { code?: string }) => error.code === "42501",
    );
    await assert.rejects(
      () => platformPool.query("DELETE FROM producto"),
      (error: { code?: string }) => error.code === "42501",
    );
  });

  it("MQ-03: suspender socio revoca sesiones de dueño y colaboradores al instante sin borrar productos; reactivar restaura", async () => {
    const hasher = new ScryptPasswordHasher();
    const bus = new InProcessEventBus();
    const clock = new LimaClock();
    const idGen = new CryptoIdGenerator();
    const socios = await lifecycleRepo.listSocios();
    const socioAlfa = socios.find((s) => s.slug === "socio-alfa")!;
    const socioBeta = socios.find((s) => s.slug === "socio-beta")!;
    const alfaId = asTenantId(socioAlfa.id);
    const betaId = asTenantId(socioBeta.id);
    assert.ok(isOk(alfaId) && isOk(betaId));

    // Crear sesiones activas para dueño Alfa + colaborador Alfa + dueño Beta
    const usersAlfa = await uow.run(alfaId.value, (tx) =>
      tx.query<{ id: string }>("SELECT id FROM usuario"),
    );
    const usersBeta = await uow.run(betaId.value, (tx) =>
      tx.query<{ id: string }>("SELECT id FROM usuario"),
    );
    const collabId = crypto.randomUUID();
    await uow.run(alfaId.value, (tx) =>
      tx.query(
        "INSERT INTO usuario(id, socio_id, name, email, password_hash, role, active) VALUES ($1, $2, 'Colab 1', 'colab1@socio-alfa', 'scrypt:aa:bb', 'SOCIO_COLLABORATOR', true)",
        [collabId, alfaId.value],
      ),
    );
    await uow.run(alfaId.value, async (tx) => {
      await tx.query(
        "INSERT INTO sesion(token_hash, usuario_id, socio_id, expires_at) VALUES ('tok-alfa-owner', $1, $2, now() + interval '8 hours')",
        [usersAlfa.rows[0]!.id, alfaId.value],
      );
      await tx.query(
        "INSERT INTO sesion(token_hash, usuario_id, socio_id, expires_at) VALUES ('tok-alfa-colab', $1, $2, now() + interval '8 hours')",
        [collabId, alfaId.value],
      );
    });
    await uow.run(betaId.value, (tx) =>
      tx.query(
        "INSERT INTO sesion(token_hash, usuario_id, socio_id, expires_at) VALUES ('tok-beta-owner', $1, $2, now() + interval '8 hours')",
        [usersBeta.rows[0]!.id, betaId.value],
      ),
    );

    // Suspender Socio Alfa
    const t0 = Date.now();
    const suspendUc = new SuspendSocioUseCase(lifecycleRepo, bus, clock, idGen);
    const suspendRes = await suspendUc.execute({
      socioId: alfaId.value,
      platformAdminId,
      motivo: "Suspensión de prueba MQ-03",
    });
    const elapsedMs = Date.now() - t0;

    assert.ok(isOk(suspendRes));
    assert.equal(suspendRes.value.socio.estado, "SUSPENDIDO");
    assert.equal(suspendRes.value.revokedSessions, 2);
    assert.ok(elapsedMs < 1000, `Suspensión tardó ${elapsedMs}ms (> 1000ms)`);

    // Sesiones de Alfa = 0; sesión de Beta intacta = 1
    const alfaSessionsAfter = await uow.run(alfaId.value, (tx) => tx.query("SELECT * FROM sesion"));
    const betaSessionsAfter = await uow.run(betaId.value, (tx) => tx.query("SELECT * FROM sesion"));
    assert.equal(alfaSessionsAfter.rows.length, 0);
    assert.equal(betaSessionsAfter.rows.length, 1);

    // Reactivar Socio Alfa y comprobar datos intactos
    const reactivateUc = new ReactivateSocioUseCase(lifecycleRepo, bus, clock, idGen);
    const reactRes = await reactivateUc.execute({
      socioId: alfaId.value,
      platformAdminId,
    });
    assert.ok(isOk(reactRes));
    assert.equal(reactRes.value.estado, "ACTIVO");

    const alfaProdsAfter = await uow.run(alfaId.value, (tx) =>
      tx.query<{ nombre: string }>("SELECT nombre FROM producto"),
    );
    assert.equal(alfaProdsAfter.rows.length, 1);
    assert.equal(alfaProdsAfter.rows[0]?.nombre, "Producto Privado Alfa");

    // Reset password dueño + auditoría
    const resetUc = new ResetOwnerPasswordUseCase(lifecycleRepo, hasher, bus, clock, idGen);
    const resetRes = await resetUc.execute({ socioId: alfaId.value, platformAdminId });
    assert.ok(isOk(resetRes));

    const auditEvents = await lifecycleRepo.listSocioEvents(alfaId.value);
    const actions = auditEvents.map((e) => e.accion);
    assert.ok(actions.includes("CREADO"));
    assert.ok(actions.includes("SUSPENDIDO"));
    assert.ok(actions.includes("REACTIVADO"));
    assert.ok(actions.includes("PASSWORD_RESET"));
  });
});
