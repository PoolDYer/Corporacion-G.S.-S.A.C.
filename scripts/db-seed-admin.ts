import crypto from "node:crypto";
import { Pool } from "pg";
import { ScryptPasswordHasher } from "../src/infrastructure/crypto/scrypt-hasher";

async function main() {
  const url = process.env.DATABASE_PLATFORM_ADMIN_URL ?? process.env.DATABASE_MIGRATOR_URL;
  const email = (process.env.INITIAL_PLATFORM_ADMIN_EMAIL ?? "admin@plataforma.local")
    .trim()
    .toLowerCase();
  const name = (process.env.INITIAL_PLATFORM_ADMIN_NAME ?? "Administrador de Plataforma").trim();
  const password = process.env.INITIAL_PLATFORM_ADMIN_PASSWORD;

  if (!url) {
    console.error("Falta DATABASE_PLATFORM_ADMIN_URL o DATABASE_MIGRATOR_URL.");
    process.exit(1);
  }
  if (!password || password.length < 12) {
    console.error("Define INITIAL_PLATFORM_ADMIN_PASSWORD (mínimo 12 caracteres).");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: url });
  const hasher = new ScryptPasswordHasher();
  try {
    const existing = await pool.query("SELECT id FROM platform_admin WHERE email = $1", [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      console.log(`Platform Admin ya existe: ${email} (sin cambios).`);
      return;
    }
    const id = crypto.randomUUID();
    const hash = await hasher.hash(password);
    await pool.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, $2, $3, $4, true)",
      [id, name, email, hash],
    );
    console.log(`Platform Admin inicial creado: ${email}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
