import {
  ConflictError,
  NotFoundError,
  asTenantId,
  asUserId,
  err,
  ok,
  type ISocioUnitOfWork,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type { SqlConnectionPool } from "../../../../infrastructure/db/types";
import type {
  AppModuleKey,
  AuthenticatedSocioUser,
  BusinessAreaType,
  ModulePermission,
  SocioRole,
  StoredSocioUser,
} from "../../domain/entities/socio-user";
import {
  RATE_LIMIT_MAX_ATTEMPTS,
  RATE_LIMIT_WINDOW_MS,
} from "../../domain/policies/module-permission.policy";
import type {
  IRateLimiter,
  ISocioAuthRepository,
} from "../../domain/ports/identity.ports";

interface UserRow {
  readonly id: string;
  readonly socio_id: string;
  readonly name: string;
  readonly email: string;
  readonly password_hash: string;
  readonly role: SocioRole;
  readonly active: boolean;
  readonly must_change_password: boolean;
}

interface PermRow {
  readonly area_tipo: BusinessAreaType;
  readonly modulo: AppModuleKey;
  readonly puede_leer: boolean;
  readonly puede_escribir: boolean;
}

function mapPerm(r: PermRow): ModulePermission {
  return {
    areaTipo: r.area_tipo,
    modulo: r.modulo,
    puedeLeer: r.puede_leer,
    puedeEscribir: r.puede_escribir,
  };
}

function mapUser(r: UserRow, perms: readonly ModulePermission[]): StoredSocioUser {
  const uid = asUserId(r.id);
  const tid = asTenantId(r.socio_id);
  if (!uid.ok || !tid.ok) throw new Error("UUID corrupto en tabla usuario.");
  return {
    id: uid.value,
    socioId: tid.value,
    name: r.name,
    email: r.email,
    passwordHash: r.password_hash,
    role: r.role,
    active: r.active,
    mustChangePassword: r.must_change_password,
    permissions: perms,
  };
}

export class PgSocioAuthRepository implements ISocioAuthRepository {
  constructor(private readonly uow: ISocioUnitOfWork) {}

  async findUserByEmail(socioId: TenantId, email: string): Promise<StoredSocioUser | null> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<UserRow>(
        `SELECT id, socio_id, name, email, password_hash, role, active, must_change_password
         FROM usuario WHERE email = $1 AND deleted_at IS NULL`,
        [email],
      );
      const u = rows[0];
      if (!u) return null;
      const perms = await tx.query<PermRow>(
        `SELECT area_tipo, modulo, puede_leer, puede_escribir
         FROM usuario_permiso WHERE usuario_id = $1`,
        [u.id],
      );
      return mapUser(u, perms.rows.map(mapPerm));
    });
  }

  async findUserById(socioId: TenantId, userId: UserId): Promise<StoredSocioUser | null> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<UserRow>(
        `SELECT id, socio_id, name, email, password_hash, role, active, must_change_password
         FROM usuario WHERE id = $1 AND deleted_at IS NULL`,
        [userId],
      );
      const u = rows[0];
      if (!u) return null;
      const perms = await tx.query<PermRow>(
        `SELECT area_tipo, modulo, puede_leer, puede_escribir
         FROM usuario_permiso WHERE usuario_id = $1`,
        [u.id],
      );
      return mapUser(u, perms.rows.map(mapPerm));
    });
  }

  async createSession(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly tokenHash: string;
    readonly expiresAtIso: string;
  }): Promise<void> {
    await this.uow.run(input.socioId, async (tx) => {
      await tx.query(
        `INSERT INTO sesion (token_hash, usuario_id, socio_id, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [input.tokenHash, input.userId, input.socioId, input.expiresAtIso],
      );
    });
  }

  async findSessionUser(
    socioId: TenantId,
    tokenHash: string,
  ): Promise<AuthenticatedSocioUser | null> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<UserRow>(
        `SELECT u.id, u.socio_id, u.name, u.email, u.password_hash, u.role, u.active, u.must_change_password
         FROM sesion s
         JOIN usuario u ON u.id = s.usuario_id
         WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true AND u.deleted_at IS NULL`,
        [tokenHash],
      );
      const u = rows[0];
      if (!u) return null;
      const perms = await tx.query<PermRow>(
        `SELECT area_tipo, modulo, puede_leer, puede_escribir
         FROM usuario_permiso WHERE usuario_id = $1`,
        [u.id],
      );
      const { passwordHash: _ignored, ...safeUser } = mapUser(u, perms.rows.map(mapPerm));
      void _ignored;
      return safeUser;
    });
  }

  async revokeSession(socioId: TenantId, tokenHash: string): Promise<void> {
    await this.uow.run(socioId, async (tx) => {
      await tx.query("DELETE FROM sesion WHERE token_hash = $1", [tokenHash]);
    });
  }

  async updatePasswordAndRevokeOtherSessions(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly newPasswordHash: string;
    readonly keepTokenHash?: string;
  }): Promise<void> {
    await this.uow.run(input.socioId, async (tx) => {
      await tx.query(
        `UPDATE usuario SET password_hash = $2, must_change_password = false WHERE id = $1`,
        [input.userId, input.newPasswordHash],
      );
      if (input.keepTokenHash) {
        await tx.query("DELETE FROM sesion WHERE usuario_id = $1 AND token_hash <> $2", [
          input.userId,
          input.keepTokenHash,
        ]);
      } else {
        await tx.query("DELETE FROM sesion WHERE usuario_id = $1", [input.userId]);
      }
    });
  }

  async countActiveCollaborators(socioId: TenantId): Promise<number> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM usuario
         WHERE role = 'SOCIO_COLLABORATOR' AND active = true AND deleted_at IS NULL`,
      );
      return Number(rows[0]?.cnt ?? 0);
    });
  }

  async getMaxCollaborators(socioId: TenantId): Promise<number | null> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<{ max_colaboradores: number | null }>(
        "SELECT max_colaboradores FROM socio WHERE id = $1",
        [socioId],
      );
      return rows[0]?.max_colaboradores ?? null;
    });
  }

  async createCollaborator(input: {
    readonly id: UserId;
    readonly socioId: TenantId;
    readonly name: string;
    readonly email: string;
    readonly passwordHash: string;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<AuthenticatedSocioUser, ConflictError>> {
    try {
      const user = await this.uow.run(input.socioId, async (tx) => {
        await tx.query(
          `INSERT INTO usuario (id, socio_id, name, email, password_hash, role, active, must_change_password)
           VALUES ($1, $2, $3, $4, $5, 'SOCIO_COLLABORATOR', true, true)`,
          [input.id, input.socioId, input.name, input.email, input.passwordHash],
        );
        for (const p of input.permissions) {
          await tx.query(
            `INSERT INTO usuario_permiso (usuario_id, socio_id, area_tipo, modulo, puede_leer, puede_escribir)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [input.id, input.socioId, p.areaTipo, p.modulo, p.puedeLeer, p.puedeEscribir],
          );
        }
        return {
          id: input.id,
          socioId: input.socioId,
          name: input.name,
          email: input.email,
          role: "SOCIO_COLLABORATOR" as const,
          active: true,
          mustChangePassword: true,
          permissions: input.permissions,
        };
      });
      return ok(user);
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        return err(new ConflictError(`Ya existe un usuario con el correo "${input.email}".`));
      }
      throw error;
    }
  }

  async updateCollaboratorPermissions(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<void, NotFoundError>> {
    return this.uow.run(input.socioId, async (tx) => {
      const check = await tx.query<{ id: string }>(
        "SELECT id FROM usuario WHERE id = $1 AND role = 'SOCIO_COLLABORATOR' AND deleted_at IS NULL",
        [input.userId],
      );
      if (check.rows.length === 0) {
        return err(new NotFoundError("Colaborador no encontrado."));
      }
      await tx.query("DELETE FROM usuario_permiso WHERE usuario_id = $1", [input.userId]);
      for (const p of input.permissions) {
        await tx.query(
          `INSERT INTO usuario_permiso (usuario_id, socio_id, area_tipo, modulo, puede_leer, puede_escribir)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [input.userId, input.socioId, p.areaTipo, p.modulo, p.puedeLeer, p.puedeEscribir],
        );
      }
      return ok(undefined);
    });
  }

  async listTeam(socioId: TenantId): Promise<readonly AuthenticatedSocioUser[]> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<UserRow>(
        `SELECT id, socio_id, name, email, password_hash, role, active, must_change_password
         FROM usuario WHERE deleted_at IS NULL ORDER BY role ASC, created_at ASC`,
      );
      const out: AuthenticatedSocioUser[] = [];
      for (const r of rows) {
        const perms = await tx.query<PermRow>(
          "SELECT area_tipo, modulo, puede_leer, puede_escribir FROM usuario_permiso WHERE usuario_id = $1",
          [r.id],
        );
        const { passwordHash: _ignored, ...safe } = mapUser(r, perms.rows.map(mapPerm));
        void _ignored;
        out.push(safe);
      }
      return out;
    });
  }
}

export class PgLoginRateLimiter implements IRateLimiter {
  constructor(private readonly pool: SqlConnectionPool) {}

  async checkAndIncrement(
    key: string,
    now: Date,
  ): Promise<{ readonly allowed: boolean; readonly retryAfterSeconds: number }> {
    return this.pool.withTransaction(async (tx) => {
      const { rows } = await tx.query<{ attempts: number; window_start: string | Date }>(
        "SELECT attempts, window_start FROM login_attempt WHERE key = $1 FOR UPDATE",
        [key],
      );
      const row = rows[0];
      const nowMs = now.getTime();
      if (!row) {
        await tx.query(
          "INSERT INTO login_attempt(key, attempts, window_start) VALUES ($1, 1, $2)",
          [key, now.toISOString()],
        );
        return { allowed: true, retryAfterSeconds: 0 };
      }

      const startMs = new Date(row.window_start).getTime();
      if (nowMs - startMs >= RATE_LIMIT_WINDOW_MS) {
        await tx.query(
          "UPDATE login_attempt SET attempts = 1, window_start = $2 WHERE key = $1",
          [key, now.toISOString()],
        );
        return { allowed: true, retryAfterSeconds: 0 };
      }

      if (row.attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((startMs + RATE_LIMIT_WINDOW_MS - nowMs) / 1000),
        );
        return { allowed: false, retryAfterSeconds };
      }

      await tx.query("UPDATE login_attempt SET attempts = attempts + 1 WHERE key = $1", [key]);
      return { allowed: true, retryAfterSeconds: 0 };
    });
  }

  async reset(key: string): Promise<void> {
    await this.pool.query("DELETE FROM login_attempt WHERE key = $1", [key]);
  }
}
