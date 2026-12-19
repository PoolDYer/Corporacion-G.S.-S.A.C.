import type { SqlConnectionPool } from "../../../../infrastructure/db/types";
import type { PlatformAdminUser } from "../../domain/entities/socio";
import type { IPlatformAdminAuthRepository } from "../../domain/ports/platform-admin.ports";

export class PgPlatformAdminAuthRepository implements IPlatformAdminAuthRepository {
  constructor(private readonly platformPool: SqlConnectionPool) {}

  async findByEmailWithHash(
    email: string,
  ): Promise<(PlatformAdminUser & { readonly passwordHash: string }) | null> {
    interface AdminRow {
      readonly id: string;
      readonly name: string;
      readonly email: string;
      readonly active: boolean;
      readonly password_hash: string;
    }
    const { rows } = await this.platformPool.query<AdminRow>(
      `SELECT id, name, email, active, password_hash
       FROM platform_admin
       WHERE email = $1`,
      [email],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      active: row.active,
      passwordHash: row.password_hash,
    };
  }

  async createSession(input: {
    readonly tokenHash: string;
    readonly platformAdminId: string;
    readonly expiresAtIso: string;
  }): Promise<void> {
    await this.platformPool.query(
      `INSERT INTO platform_session (token_hash, platform_admin_id, expires_at)
       VALUES ($1, $2, $3)`,
      [input.tokenHash, input.platformAdminId, input.expiresAtIso],
    );
  }

  async findSessionAdmin(tokenHash: string): Promise<PlatformAdminUser | null> {
    interface SessionRow {
      readonly id: string;
      readonly name: string;
      readonly email: string;
      readonly active: boolean;
    }
    const { rows } = await this.platformPool.query<SessionRow>(
      `SELECT a.id, a.name, a.email, a.active
       FROM platform_session s
       JOIN platform_admin a ON a.id = s.platform_admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND a.active = true`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.platformPool.query("DELETE FROM platform_session WHERE token_hash = $1", [tokenHash]);
  }

  async checkDbHealth(): Promise<{
    readonly dbOk: boolean;
    readonly totalSocios: number;
    readonly activeSocios: number;
  }> {
    interface HealthRow {
      readonly total: string;
      readonly active: string;
    }
    const { rows } = await this.platformPool.query<HealthRow>(
      `SELECT
         COUNT(*)::text AS total,
         COUNT(*) FILTER (WHERE estado = 'ACTIVO')::text AS active
       FROM socio`,
    );
    return {
      dbOk: true,
      totalSocios: Number(rows[0]?.total ?? 0),
      activeSocios: Number(rows[0]?.active ?? 0),
    };
  }
}
