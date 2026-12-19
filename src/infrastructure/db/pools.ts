import { Pool } from "pg";
import type { ITransactionContext, QueryResultRow } from "../../shared-kernel";
import { closeLocalPglite, createLocalPglitePool } from "./pglite-dev-pool";
import type { SqlConnectionPool } from "./types";

class PgPoolAdapter implements SqlConnectionPool {
  constructor(private readonly pool: Pool) {}

  async query<T extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<{ readonly rows: readonly T[]; readonly rowCount: number }> {
    const res = await this.pool.query(sql, [...params]);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? 0 };
  }

  async withTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const tx: ITransactionContext = {
        async query<R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ) {
          const res = await client.query(sql, [...params]);
          return { rows: res.rows as R[], rowCount: res.rowCount ?? 0 };
        },
      };
      const result = await fn(tx);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

const globalPools = globalThis as unknown as {
  gsAppPool?: Pool;
  gsPlatformAdminPool?: Pool;
};

export function getAppDbPool(): SqlConnectionPool {
  const url = process.env.DATABASE_APP_URL;
  if (!url) {
    const localDir = process.env.LOCAL_PGLITE_DIR;
    if (localDir) {
      return createLocalPglitePool(localDir, "app_user");
    }
    throw new Error("Falta configurar DATABASE_APP_URL (rol app_user sin BYPASSRLS).");
  }
  globalPools.gsAppPool ??= new Pool({ connectionString: url, max: 10 });
  return new PgPoolAdapter(globalPools.gsAppPool);
}

export function getPlatformAdminDbPool(): SqlConnectionPool {
  const url = process.env.DATABASE_PLATFORM_ADMIN_URL;
  if (!url) {
    const localDir = process.env.LOCAL_PGLITE_DIR;
    if (localDir) {
      return createLocalPglitePool(localDir, "platform_admin_db");
    }
    throw new Error("Falta configurar DATABASE_PLATFORM_ADMIN_URL (rol platform_admin_db).");
  }
  globalPools.gsPlatformAdminPool ??= new Pool({ connectionString: url, max: 5 });
  return new PgPoolAdapter(globalPools.gsPlatformAdminPool);
}

export async function closeAllDbPools(): Promise<void> {
  await Promise.all([
    globalPools.gsAppPool?.end(),
    globalPools.gsPlatformAdminPool?.end(),
    closeLocalPglite(),
  ]);
  globalPools.gsAppPool = undefined;
  globalPools.gsPlatformAdminPool = undefined;
}
