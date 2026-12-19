import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { runMigrationsOnClient } from "../../scripts/db-migrate";
import { verifyCsrfOrigin } from "../../src/infrastructure/http/socio-guard";
import { validateImageMagicBytes } from "../../src/modules/branding-domains/public-api";

const BUSINESS_TABLES = [
  "producto",
  "stock_ajuste",
  "stock_alerta",
  "venta",
  "venta_item",
  "venta_perdida",
  "entrada",
  "entrada_item",
  "pago_financiamiento",
  "gasto",
  "tesoreria",
  "apertura_caja",
  "entrega_caja",
  "mov_banco",
  "audit_log",
  "categoria",
  "mov_recurrente",
  "mov_financiero",
  "kardex",
  "presupuesto",
  "presupuesto_alerta",
  "google_conexion",
] as const;

describe("Fase 4 Seguridad — Auditoría OWASP, FORCE RLS Global, Caddy y PWA (MQ-01, MQ-02, MQ-05, MQ-14)", () => {
  let pg: PGlite;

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
  });

  after(async () => {
    await pg.close();
  });

  it("MQ-01: 100 % de las 29 tablas multi-socio (7 núcleo + 22 negocio) tienen ENABLE y FORCE ROW LEVEL SECURITY", async () => {
    const allTenantTables = [
      "socio",
      "marca",
      "dominio",
      "area",
      "usuario",
      "usuario_permiso",
      "sesion",
      ...BUSINESS_TABLES,
    ];

    const res = await pg.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind = 'r'
          AND c.relname = ANY($1::text[])`,
      [allTenantTables],
    );

    assert.equal(
      res.rows.length,
      allTenantTables.length,
      "Todas las tablas multi-socio esperadas deben existir en el esquema public",
    );

    for (const row of res.rows) {
      assert.equal(row.relrowsecurity, true, `Falta ENABLE ROW LEVEL SECURITY en ${row.relname}`);
      assert.equal(
        row.relforcerowsecurity,
        true,
        `Falta FORCE ROW LEVEL SECURITY en ${row.relname}`,
      );
    }

    // Verificar también que app_user posee NOBYPASSRLS (rolbypassrls = false)
    const roleRes = await pg.query<{ rolname: string; rolbypassrls: boolean }>(
      `SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname IN ('app_user', 'platform_admin_db')`,
    );
    const appRole = roleRes.rows.find((r) => r.rolname === "app_user");
    assert.ok(appRole, "Rol app_user debe existir");
    assert.equal(appRole.rolbypassrls, false, "app_user jamás debe tener BYPASSRLS");
  });

  it("MQ-02: el rol platform_admin_db recibe 42501 permission denied en TODAS las 22 tablas de negocio", async () => {
    for (const table of BUSINESS_TABLES) {
      await assert.rejects(
        async () => {
          await pg.transaction(async (tx) => {
            await tx.query("SET LOCAL ROLE platform_admin_db");
            await tx.query(`SELECT count(*) FROM ${table}`);
          });
        },
        (err: { code?: string }) => err.code === "42501",
        `platform_admin_db no debe tener permisos de lectura en ${table}`,
      );
    }
  });

  it("OWASP A01/A05: verificación CSRF Origin vs Host y bloqueo de magic bytes falsificados", () => {
    // Mismo origen -> permitido (null)
    const okReq = new Request("https://norte.corporaciongs.com/api/commerce/sales", {
      method: "POST",
      headers: {
        host: "norte.corporaciongs.com",
        origin: "https://norte.corporaciongs.com",
      },
    });
    assert.equal(verifyCsrfOrigin(okReq), null);

    // Origen cruzado (CSRF) -> rechazado con HTTP 403
    const evilReq = new Request("https://norte.corporaciongs.com/api/commerce/sales", {
      method: "POST",
      headers: {
        host: "norte.corporaciongs.com",
        origin: "https://atacante.example.com",
      },
    });
    const csrfBlocked = verifyCsrfOrigin(evilReq);
    assert.ok(csrfBlocked);
    assert.equal(csrfBlocked.status, 403);

    // Archivo SVG/HTML malicioso renombrado a .png -> rechazado por magic bytes
    const fakePng = Buffer.from("<svg onload=alert(1)></svg>", "utf8");
    const uploadCheck = validateImageMagicBytes(fakePng);
    assert.equal(uploadCheck.ok, false);
  });

  it("MQ-05 & MQ-14: Caddyfile bloquea /api/caddy/* externamente con cabeceras de seguridad y SW impone Network-Only en /api/*", async () => {
    const caddyfile = await fs.readFile(path.join(process.cwd(), "docker", "Caddyfile"), "utf8");
    assert.match(caddyfile, /on_demand_tls/);
    assert.match(caddyfile, /ask\s+http:\/\/app:3000\/api\/caddy\/ask/);
    assert.match(caddyfile, /@internalCaddy\s+path\s+\/api\/caddy\/\*/);
    assert.match(caddyfile, /respond\s+@internalCaddy\s+404/);
    assert.match(caddyfile, /Strict-Transport-Security/);
    assert.match(caddyfile, /X-Content-Type-Options\s+"nosniff"/);
    assert.match(caddyfile, /X-Frame-Options\s+"DENY"/);

    const sw = await fs.readFile(path.join(process.cwd(), "public", "sw.js"), "utf8");
    assert.match(sw, /url\.pathname\.startsWith\("\/api\/"\)/);
    assert.match(sw, /PURGE_CACHES/);
    assert.match(sw, /OFFLINE_URL\s*=\s*"\/offline"/);
  });
});
