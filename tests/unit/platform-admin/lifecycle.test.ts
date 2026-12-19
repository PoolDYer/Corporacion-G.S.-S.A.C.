import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ConflictError,
  InProcessEventBus,
  LimaClock,
  NotFoundError,
  err,
  isErr,
  isOk,
  ok,
} from "../../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../../src/infrastructure/crypto/scrypt-hasher";
import type {
  PlatformAdminUser,
  ProvisionSocioBundle,
  SocioEventRecord,
  SocioSummary,
} from "../../../src/modules/platform-admin/domain/entities/socio";
import type {
  IIdGenerator,
  IPlatformAdminAuthRepository,
  ISocioLifecycleRepository,
} from "../../../src/modules/platform-admin/domain/ports/platform-admin.ports";
import { AuthenticatePlatformAdminUseCase } from "../../../src/modules/platform-admin/application/use-cases/authenticate-platform-admin.use-case";
import { CreateSocioUseCase } from "../../../src/modules/platform-admin/application/use-cases/create-socio.use-case";
import { ReactivateSocioUseCase } from "../../../src/modules/platform-admin/application/use-cases/reactivate-socio.use-case";
import { ResetOwnerPasswordUseCase } from "../../../src/modules/platform-admin/application/use-cases/reset-owner-password.use-case";
import { SuspendSocioUseCase } from "../../../src/modules/platform-admin/application/use-cases/suspend-socio.use-case";

class SequentialIdGen implements IIdGenerator {
  private seq = 1;
  nextUuid(): string {
    const hex = (this.seq++).toString(16).padStart(12, "0");
    return `00000000-0000-4000-8000-${hex}`;
  }
}

class InMemorySocioLifecycleRepo implements ISocioLifecycleRepository {
  readonly bundles = new Map<string, ProvisionSocioBundle>();
  readonly socios = new Map<string, SocioSummary>();
  readonly events: SocioEventRecord[] = [];
  readonly activeSessionsBySocio = new Map<string, number>();

  async createProvisionedSocio(bundle: ProvisionSocioBundle) {
    for (const s of this.socios.values()) {
      if (s.slug === bundle.slug) {
        return err(new ConflictError(`Slug duplicado: ${bundle.slug}`));
      }
    }
    const summary: SocioSummary = {
      id: bundle.socioId,
      nombreComercial: bundle.nombreComercial,
      slug: bundle.slug,
      estado: "ACTIVO",
      maxColaboradores: bundle.maxColaboradores,
      suspendidoEn: null,
      motivoSuspension: null,
      primaryHost: bundle.primaryDomain.host,
      ownerEmail: bundle.ownerUser.email,
      ownerName: bundle.ownerUser.name,
      createdAt: "2026-12-19T15:00:00.000Z",
    };
    this.bundles.set(bundle.socioId, bundle);
    this.socios.set(bundle.socioId, summary);
    this.events.push({
      id: bundle.eventId,
      socioId: bundle.socioId,
      platformAdminId: bundle.platformAdminId,
      accion: "CREADO",
      motivo: "Alta inicial",
      createdAt: "2026-12-19T15:00:00.000Z",
    });
    return ok(summary);
  }

  async listSocios() {
    return [...this.socios.values()];
  }

  async findSocioById(socioId: string) {
    return this.socios.get(socioId) ?? null;
  }

  async listSocioEvents(socioId: string) {
    return this.events.filter((e) => e.socioId === socioId);
  }

  async suspendSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }) {
    const existing = this.socios.get(input.socioId);
    if (!existing) return err(new NotFoundError("No encontrado"));
    const updated: SocioSummary = {
      ...existing,
      estado: "SUSPENDIDO",
      suspendidoEn: "2026-12-19T15:10:00.000Z",
      motivoSuspension: input.motivo,
    };
    this.socios.set(input.socioId, updated);
    const revokedSessions = this.activeSessionsBySocio.get(input.socioId) ?? 0;
    this.activeSessionsBySocio.set(input.socioId, 0);
    this.events.push({
      id: input.eventId,
      socioId: input.socioId,
      platformAdminId: input.platformAdminId,
      accion: "SUSPENDIDO",
      motivo: input.motivo,
      createdAt: "2026-12-19T15:10:00.000Z",
    });
    return ok({ socio: updated, revokedSessions });
  }

  async reactivateSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }) {
    const existing = this.socios.get(input.socioId);
    if (!existing) return err(new NotFoundError("No encontrado"));
    const updated: SocioSummary = {
      ...existing,
      estado: "ACTIVO",
      suspendidoEn: null,
      motivoSuspension: null,
    };
    this.socios.set(input.socioId, updated);
    this.events.push({
      id: input.eventId,
      socioId: input.socioId,
      platformAdminId: input.platformAdminId,
      accion: "REACTIVADO",
      motivo: input.motivo,
      createdAt: "2026-12-19T15:20:00.000Z",
    });
    return ok(updated);
  }

  async resetOwnerPasswordAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly newPasswordHash: string;
  }) {
    const existing = this.socios.get(input.socioId);
    if (!existing) return err(new NotFoundError("No encontrado"));
    const revokedSessions = this.activeSessionsBySocio.get(input.socioId) ?? 0;
    this.activeSessionsBySocio.set(input.socioId, 0);
    this.events.push({
      id: input.eventId,
      socioId: input.socioId,
      platformAdminId: input.platformAdminId,
      accion: "PASSWORD_RESET",
      motivo: "Reset clave",
      createdAt: "2026-12-19T15:30:00.000Z",
    });
    return ok({ ownerEmail: existing.ownerEmail, revokedSessions });
  }
}

describe("platform-admin — casos de uso y factory (CU-01, CU-02, RF-001..RF-008)", () => {
  it("crea socio con 2 áreas (CORP. G.S. S.A. / 200 bps en COMUN y PROPIO vacío), clave scrypt y evento", async () => {
    const repo = new InMemorySocioLifecycleRepo();
    const hasher = new ScryptPasswordHasher();
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T15:00:00Z"));
    const published: string[] = [];
    bus.subscribe("SocioCreated", (e) => {
      published.push(e.socioId);
    });

    const uc = new CreateSocioUseCase(repo, hasher, bus, clock, new SequentialIdGen());
    const result = await uc.execute({
      nombreComercial: "Comercial Alfa S.A.C.",
      slug: "alfa-norte",
      ownerName: "Juan Pérez",
      platformAdminId: "admin-1",
      baseDomain: "corporaciongs.com",
    });

    assert.ok(isOk(result));
    assert.equal(result.value.socio.slug, "alfa-norte");
    assert.equal(result.value.socio.primaryHost, "alfa-norte.corporaciongs.com");
    assert.equal(result.value.socio.ownerEmail, "dueno@alfa-norte");
    assert.equal(result.value.temporaryPassword.length, 16);

    const bundle = repo.bundles.get(result.value.socio.id);
    assert.ok(bundle);
    assert.equal(bundle.areas.length, 2);
    assert.equal(bundle.areas[0].tipo, "COMUN");
    assert.equal(bundle.areas[0].proveedorDefecto, "CORP. G.S. S.A.");
    assert.equal(bundle.areas[0].interesCreditoBps, 200);
    assert.equal(bundle.areas[1].tipo, "PROPIO");
    assert.equal(bundle.areas[1].motor, "GENERICO");
    assert.equal(await hasher.verify(result.value.temporaryPassword, bundle.ownerUser.passwordHash), true);
    assert.deepEqual(published, [result.value.socio.id]);

    // Slug duplicado o reservado rechazado
    const dup = await uc.execute({
      nombreComercial: "Otra Empresa",
      slug: "alfa-norte",
      ownerName: "Ana",
      platformAdminId: "admin-1",
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isErr(dup));
    assert.equal(dup.error.httpStatus, 409);

    const reserved = await uc.execute({
      nombreComercial: "Admin Fake",
      slug: "admin",
      ownerName: "Ana",
      platformAdminId: "admin-1",
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isErr(reserved));
    assert.equal(reserved.error.httpStatus, 400);
  });

  it("suspende con motivo obligatorio, revoca sesiones, reactiva y resetea contraseña", async () => {
    const repo = new InMemorySocioLifecycleRepo();
    const hasher = new ScryptPasswordHasher();
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T15:00:00Z"));
    const idGen = new SequentialIdGen();
    const events: string[] = [];
    bus.subscribe("SocioSuspended", (e) => { events.push(e.eventName); });
    bus.subscribe("SocioReactivated", (e) => { events.push(e.eventName); });
    bus.subscribe("SocioOwnerPasswordReset", (e) => { events.push(e.eventName); });

    const createUc = new CreateSocioUseCase(repo, hasher, bus, clock, idGen);
    const created = await createUc.execute({
      nombreComercial: "Socio Beta",
      slug: "socio-beta",
      ownerName: "María López",
      platformAdminId: "admin-1",
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(created));
    const socioId = created.value.socio.id;
    repo.activeSessionsBySocio.set(socioId, 3);

    const suspendUc = new SuspendSocioUseCase(repo, bus, clock, idGen);
    assert.ok(isErr(await suspendUc.execute({ socioId, platformAdminId: "admin-1", motivo: " " })));

    const suspended = await suspendUc.execute({
      socioId,
      platformAdminId: "admin-1",
      motivo: "Cuota VPS vencida",
    });
    assert.ok(isOk(suspended));
    assert.equal(suspended.value.socio.estado, "SUSPENDIDO");
    assert.equal(suspended.value.revokedSessions, 3);

    const reactivateUc = new ReactivateSocioUseCase(repo, bus, clock, idGen);
    const reactivated = await reactivateUc.execute({ socioId, platformAdminId: "admin-1" });
    assert.ok(isOk(reactivated));
    assert.equal(reactivated.value.estado, "ACTIVO");

    const resetUc = new ResetOwnerPasswordUseCase(repo, hasher, bus, clock, idGen);
    const resetRes = await resetUc.execute({ socioId, platformAdminId: "admin-1" });
    assert.ok(isOk(resetRes));
    assert.equal(resetRes.value.temporaryPassword.length, 16);
    assert.deepEqual(events, ["SocioSuspended", "SocioReactivated", "SocioOwnerPasswordReset"]);
  });

  it("AuthenticatePlatformAdminUseCase verifica scrypt y crea sesión de 8 horas", async () => {
    const hasher = new ScryptPasswordHasher();
    const storedHash = await hasher.hash("SuperClaveSegura2026!");
    const createdSessions: string[] = [];
    const authRepo: IPlatformAdminAuthRepository = {
      async findByEmailWithHash(email) {
        if (email !== "admin@plataforma.local") return null;
        return {
          id: "pa-1",
          name: "Super Admin",
          email,
          active: true,
          passwordHash: storedHash,
        };
      },
      async createSession({ tokenHash }) {
        createdSessions.push(tokenHash);
      },
      async findSessionAdmin(): Promise<PlatformAdminUser | null> {
        return null;
      },
      async revokeSession() {},
      async checkDbHealth() {
        return { dbOk: true, totalSocios: 0, activeSocios: 0 };
      },
    };

    const clock = new LimaClock(() => new Date("2026-12-19T15:00:00.000Z"));
    const uc = new AuthenticatePlatformAdminUseCase(authRepo, hasher, clock);

    assert.ok(isErr(await uc.execute({ email: "admin@plataforma.local", password: "wrong" })));
    const okLogin = await uc.execute({
      email: "ADMIN@PLATAFORMA.LOCAL",
      password: "SuperClaveSegura2026!",
    });
    assert.ok(isOk(okLogin));
    assert.equal(okLogin.value.expiresAtIso, "2026-12-19T23:00:00.000Z");
    assert.equal(createdSessions.length, 1);
    assert.equal(createdSessions[0], hasher.hashSessionToken(okLogin.value.rawSessionToken));
  });
});
