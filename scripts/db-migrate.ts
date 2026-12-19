import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

export async function runMigrationsOnClient(
  execSql: (sql: string) => Promise<void>,
  querySql: <T = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ) => Promise<{ rows: T[] }>,
  migrationsDir = path.resolve(process.cwd(), "db/migrations"),
): Promise<string[]> {
  await execSql(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));

  const applied = new Set(
    (await querySql<{ version: string }>("SELECT version FROM schema_migrations")).rows.map(
      (r) => r.version,
    ),
  );

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    await execSql(sql);
    await querySql("INSERT INTO schema_migrations(version) VALUES ($1) ON CONFLICT DO NOTHING", [
      file,
    ]);
    newlyApplied.push(file);
  }
  return newlyApplied;
}

if (require.main === module) {
  const url = process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("Falta DATABASE_MIGRATOR_URL para ejecutar migraciones.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  runMigrationsOnClient(
    async (sql) => {
      await pool.query(sql);
    },
    async <T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) => {
      const res = await pool.query(sql, [...params]);
      return { rows: res.rows as T[] };
    },
  )
    .then((applied) => {
      console.log(
        applied.length
          ? `Migraciones aplicadas: ${applied.join(", ")}`
          : "Base de datos ya actualizada (0 migraciones pendientes).",
      );
    })
    .catch((error) => {
      console.error("Error ejecutando migraciones:", error);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
