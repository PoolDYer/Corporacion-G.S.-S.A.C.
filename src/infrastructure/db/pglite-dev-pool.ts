import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { ITransactionContext, QueryResultRow } from "../../shared-kernel";
import { ScryptPasswordHasher } from "../crypto/scrypt-hasher";
import type { SqlConnectionPool } from "./types";

interface PgliteLike {
  exec(sql: string): Promise<unknown>;
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; affectedRows?: number }>;
  transaction<T>(
    fn: (tx: {
      query<R = Record<string, unknown>>(
        sql: string,
        params?: unknown[],
      ): Promise<{ rows: R[]; affectedRows?: number }>;
    }) => Promise<T>,
  ): Promise<T>;
  close(): Promise<void>;
}

const globalPglite = globalThis as unknown as {
  gsLocalPglitePromise?: Promise<PgliteLike>;
};

async function initLocalPglite(dataDir: string): Promise<PgliteLike> {
  await fs.mkdir(dataDir, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(dataDir) as unknown as PgliteLike;

  // Ejecutar migraciones SQL idempotentes en orden
  await pg.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  const migrationsDir = path.join(process.cwd(), "db", "migrations");
  const files = (await fs.readdir(migrationsDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const applied = await pg.query<{ filename: string }>("SELECT filename FROM schema_migrations");
  const appliedSet = new Set(applied.rows.map((r) => r.filename));

  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
    await pg.exec(sql);
    await pg.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
  }

  // Sembrar Administrador de Plataforma inicial si no existe ninguno
  const email = (process.env.INITIAL_PLATFORM_ADMIN_EMAIL ?? "admin@corporaciongs.local")
    .trim()
    .toLowerCase();
  const name = (process.env.INITIAL_PLATFORM_ADMIN_NAME ?? "Administrador de Plataforma").trim();
  const password = process.env.INITIAL_PLATFORM_ADMIN_PASSWORD ?? "AdminLocal#2026";

  const existing = await pg.query<{ id: string }>(
    "SELECT id FROM platform_admin WHERE email = $1",
    [email],
  );
  if (existing.rows.length === 0) {
    const hasher = new ScryptPasswordHasher();
    const hash = await hasher.hash(password);
    await pg.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, $2, $3, $4, true)",
      [crypto.randomUUID(), name, email, hash],
    );
  }

  return pg;
}

function getOrInitLocalPglite(dataDir: string): Promise<PgliteLike> {
  globalPglite.gsLocalPglitePromise ??= initLocalPglite(dataDir);
  return globalPglite.gsLocalPglitePromise;
}

class PgliteRoleScopedPool implements SqlConnectionPool {
  constructor(
    private readonly dataDir: string,
    private readonly role: "app_user" | "platform_admin_db",
  ) {}

  async query<T extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<{ readonly rows: readonly T[]; readonly rowCount: number }> {
    return this.withTransaction((tx) => tx.query<T>(sql, params));
  }

  async withTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    const pg = await getOrInitLocalPglite(this.dataDir);
    return pg.transaction(async (rawTx) => {
      await rawTx.query(`SET LOCAL ROLE ${this.role}`);
      const tx: ITransactionContext = {
        async query<R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ) {
          const res = await rawTx.query<R>(sql, [...params]);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
      };
      return fn(tx);
    });
  }
}

export function createLocalPglitePool(
  dataDir: string,
  role: "app_user" | "platform_admin_db",
): SqlConnectionPool {
  return new PgliteRoleScopedPool(dataDir, role);
}

export async function closeLocalPglite(): Promise<void> {
  if (!globalPglite.gsLocalPglitePromise) return;
  const pg = await globalPglite.gsLocalPglitePromise;
  await pg.close();
  globalPglite.gsLocalPglitePromise = undefined;
}
