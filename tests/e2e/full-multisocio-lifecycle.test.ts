import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { runMigrationsOnClient } from "../../scripts/db-migrate";
import {
  InProcessEventBus,
  LimaClock,
  asTenantId,
  asUserId,
  isOk,
  type ITransactionContext,
  type QueryResultRow,
} from "../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../src/infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../../src/infrastructure/db/pg-socio-unit-of-work";
import type { SqlConnectionPool } from "../../src/infrastructure/db/types";
import { AreasCatalogUseCases } from "../../src/modules/areas-catalog/application/use-cases/areas-catalog.use-cases";
import { PgAreasCatalogRepository } from "../../src/modules/areas-catalog/infrastructure/pg/pg-areas-catalog.repository";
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
import { BudgetsAnalyticsUseCases } from "../../src/modules/budgets-analytics/application/budgets-analytics.use-cases";
import {
  BrandedPdfHtmlExporter,
  SpreadsheetReportExporter,
} from "../../src/modules/budgets-analytics/domain/budgets-analytics.domain";
import { PgBudgetsAnalyticsRepository } from "../../src/modules/budgets-analytics/infrastructure/pg-budgets-analytics.repository";
import { CommerceCommonUseCases } from "../../src/modules/commerce-common/application/use-cases/commerce-common.use-cases";
import { PgCommerceRepository } from "../../src/modules/commerce-common/infrastructure/pg/pg-commerce.repository";
import {
  FreezeCurrencyAmountUseCase,
  SyncDailyExchangeRateUseCase,
} from "../../src/modules/currency/application/currency.use-cases";
import { PgExchangeRateRepository } from "../../src/modules/currency/infrastructure/pg-currency.repository";
import { GenericBusinessUseCases } from "../../src/modules/generic-business/application/generic-business.use-cases";
import { PgGenericBusinessRepository } from "../../src/modules/generic-business/infrastructure/pg-generic-business.repository";
import { ChangePasswordUseCase } from "../../src/modules/identity-access/application/use-cases/change-password.use-case";
import { LoginSocioUserUseCase } from "../../src/modules/identity-access/application/use-cases/login-socio-user.use-case";
import {
  PgLoginRateLimiter,
  PgSocioAuthRepository,
} from "../../src/modules/identity-access/infrastructure/pg/pg-socio-auth.repository";
import { CreateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/create-socio.use-case";
import { ReactivateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/reactivate-socio.use-case";
import { SuspendSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/suspend-socio.use-case";
import { CryptoIdGenerator } from "../../src/modules/platform-admin/infrastructure/crypto/crypto-id-generator";
import { PgSocioLifecycleRepository } from "../../src/modules/platform-admin/infrastructure/pg/pg-socio-lifecycle.repository";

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

describe("Fase 4 E2E — Ciclo Completo Multi-Socio (8 módulos + Suspensión + Backup/Restore)", () => {
  let pg: PGlite;
  let appPool: SqlConnectionPool;
  let platformPool: SqlConnectionPool;
  let uow: PostgresSocioUnitOfWork;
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
    platformAdminId = crypto.randomUUID();
    await pg.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, 'Root Admin', 'admin@corporaciongs.com', 'scrypt:a:b', true)",
      [platformAdminId],
    );
    appPool = new RoleScopedPool(pg, "app_user");
    platformPool = new RoleScopedPool(pg, "platform_admin_db");
    uow = new PostgresSocioUnitOfWork(appPool);
  });

  after(async () => {
    await pg.close();
  });

  it("Ejecuta el ciclo integral de 2 socios independientes: alta, marca, dominio Caddy, 2 áreas, consolidado, exportación, suspensión/reactivación y backup/restore", async () => {
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T16:30:00Z"));
    const hasher = new ScryptPasswordHasher();
    const idGen = new CryptoIdGenerator();
    const cache = new LruTenantHostCache();
    bus.subscribe("SocioSuspended", (e) => cache.invalidateSocio(e.socioId));
    bus.subscribe("SocioReactivated", (e) => cache.invalidateSocio(e.socioId));

    const lifecycleRepo = new PgSocioLifecycleRepository(platformPool);
    const createSocio = new CreateSocioUseCase(lifecycleRepo, hasher, bus, clock, idGen);
    const suspendSocio = new SuspendSocioUseCase(lifecycleRepo, bus, clock, idGen);
    const reactivateSocio = new ReactivateSocioUseCase(lifecycleRepo, bus, clock, idGen);

    // 1. Alta de dos socios independientes
    const sNorteRes = await createSocio.execute({
      nombreComercial: "Inversiones Norte S.A.C.",
      slug: "norte",
      ownerName: "Carlos Mendoza",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    const sSurRes = await createSocio.execute({
      nombreComercial: "Comercial Sur E.I.R.L.",
      slug: "sur",
      ownerName: "Elena Quispe",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(sNorteRes) && isOk(sSurRes));
    const norteId = asTenantId(sNorteRes.value.socio.id);
    const surId = asTenantId(sSurRes.value.socio.id);
    assert.ok(isOk(norteId) && isOk(surId));

    // 2. Autenticación scoped por Host + cambio de contraseña temporal obligatorio
    const authRepo = new PgSocioAuthRepository(uow);
    const rateLimiter = new PgLoginRateLimiter(appPool);
    const loginUc = new LoginSocioUserUseCase(authRepo, hasher, rateLimiter, clock);
    const changePwdUc = new ChangePasswordUseCase(authRepo, hasher);

    const loginRes = await loginUc.execute({
      socioId: norteId.value,
      socioSlug: "norte",
      socioStatus: "ACTIVO",
      email: sNorteRes.value.socio.ownerEmail,
      password: sNorteRes.value.temporaryPassword,
      clientIp: "190.10.1.5",
    });
    assert.ok(isOk(loginRes));
    assert.equal(loginRes.value.user.mustChangePassword, true);

    const ownerUserId = asUserId(loginRes.value.user.id);
    assert.ok(isOk(ownerUserId));
    const changeRes = await changePwdUc.execute({
      socioId: norteId.value,
      userId: ownerUserId.value,
      currentPassword: sNorteRes.value.temporaryPassword,
      newPassword: "NorteSecure#2026",
      keepTokenHash: hasher.hashSessionToken(loginRes.value.rawSessionToken),
    });
    assert.ok(isOk(changeRes));

    // 3. Marca blanca WCAG AA + dominio propio verificado (Caddy fail-closed)
    const brandingRepo = new PgBrandingRepository(platformPool, uow);
    const domainRepo = new PgDomainRepository(platformPool, uow);
    const updateBranding = new UpdateBrandingUseCase(brandingRepo, cache, bus, clock);
    const manageDomains = new ManageCustomDomainsUseCase(
      domainRepo,
      { pointsToExpectedTarget: async (host) => host === "panel.inversionesnorte.pe" },
      () => crypto.randomUUID(),
    );
    const authorizeCaddy = new AuthorizeCaddyDomainUseCase(domainRepo, "admin.corporaciongs.com");
    const resolveTenant = new ResolveTenantByHostUseCase(brandingRepo, cache);

    const brandUpd = await updateBranding.execute({
      socioId: norteId.value,
      nombrePanel: "Portal Norte Pro",
      colorPrimario: "#1D4ED8",
      colorSecundario: "#1E293B",
      colorAcento: "#047857",
      tipografia: "Plus Jakarta Sans",
      modo: "light",
    });
    assert.ok(isOk(brandUpd));
    assert.ok(brandUpd.value.contrastRatio >= 4.5);

    const regDom = await manageDomains.register(norteId.value, "panel.inversionesnorte.pe");
    assert.ok(isOk(regDom));
    assert.equal(await authorizeCaddy.execute("panel.inversionesnorte.pe"), false); // aún no verificado

    const verDom = await manageDomains.verify({
      socioId: norteId.value,
      domainId: regDom.value.id,
      expectedCnameTarget: "cname.corporaciongs.com",
    });
    assert.ok(isOk(verDom) && verDom.value.verified);
    assert.equal(await authorizeCaddy.execute("panel.inversionesnorte.pe"), true);
    assert.equal(await authorizeCaddy.execute("desconocido.evil.org"), false);

    const resolvedNorte = await resolveTenant.execute("panel.inversionesnorte.pe");
    assert.equal(resolvedNorte?.brand.nombrePanel, "Portal Norte Pro");

    // 4. Catálogo vacío + independencia de tasa de interés (Norte cambia a 3.5 %, Sur sigue en 2 %)
    const catalog = new AreasCatalogUseCases(
      new PgAreasCatalogRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const norteAreas = await catalog.listAreas(norteId.value);
    const surAreas = await catalog.listAreas(surId.value);
    const norteComun = norteAreas.find((a) => a.tipo === "COMUN")!;
    const nortePropio = norteAreas.find((a) => a.tipo === "PROPIO")!;
    const surComun = surAreas.find((a) => a.tipo === "COMUN")!;

    assert.equal(
      (await catalog.listProductsWithMetrics(norteId.value, norteComun.id)).products.length,
      0,
    );
    assert.equal(norteComun.interesCreditoBps, 200);
    assert.equal(surComun.interesCreditoBps, 200);

    const updArea = await catalog.updateAreaConfig({
      socioId: norteId.value,
      areaId: norteComun.id,
      nombreVisible: "=CMD|'/C calc'!A0 Distribuidora Norte", // prueba anti-Formula Injection
      proveedorDefecto: "PROVEEDOR NORTE S.A.",
      interesCreditoPercent: 3.5, // 350 bps
    });
    assert.ok(isOk(updArea));
    const surComunAfter = (await catalog.listAreas(surId.value)).find((a) => a.tipo === "COMUN")!;
    assert.equal(surComunAfter.interesCreditoBps, 200, "Cambio de Norte no debe afectar a Sur");

    // 5. Moneda BCRP (USD -> PEN congelado) + Operación completa en Negocio Común y Negocio Propio
    const currencyRepo = new PgExchangeRateRepository(appPool);
    const syncRate = new SyncDailyExchangeRateUseCase(
      {
        fetchDailyRate: async (fecha: string) => ({
          fecha,
          compra: 3.74,
          venta: 3.75,
          fuente: "BCRP",
        }),
      },
      currencyRepo,
      clock,
    );
    await syncRate.execute("2026-12-19");
    const freezeMoney = new FreezeCurrencyAmountUseCase(currencyRepo, clock);
    const frozenUsdExpense = await freezeMoney.execute(
      {
        currency: "USD",
        amountMajor: 100, // $100.00 @ 3.75 = S/ 375.00
      },
      "2026-12-19",
    );
    assert.ok(isOk(frozenUsdExpense));
    assert.equal(frozenUsdExpense.value.montoPenCents, 37500n);

    const commerce = new CommerceCommonUseCases(
      new PgCommerceRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const generic = new GenericBusinessUseCases(
      new PgGenericBusinessRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const budgets = new BudgetsAnalyticsUseCases(
      new PgBudgetsAnalyticsRepository(uow),
      [new SpreadsheetReportExporter(), new BrandedPdfHtmlExporter()],
      () => crypto.randomUUID(),
    );

    const prod = await catalog.createProduct({
      socioId: norteId.value,
      areaId: norteComun.id,
      codigo: "N-001",
      nombre: "Producto Norte Prueba",
      stockInicial: 0,
      precioVenta: 100,
      precioCompra: 60,
    });
    assert.ok(isOk(prod));

    // Entrada crédito con tasa 3.5 % de Norte: 10 uds @ S/ 60 = S/ 600 -> deuda S/ 621.00
    const receipt = await commerce.registerReceipt({
      socioId: norteId.value,
      areaId: norteComun.id,
      fecha: "2026-12-15",
      modalidad: "CREDITO",
      items: [{ productId: prod.value.id, quantity: 10 }],
      usuarioId: ownerUserId.value,
    });
    assert.ok(isOk(receipt));
    assert.equal(receipt.value.deudaInicialPen, 62100n);
    assert.equal(receipt.value.interesBpsAplicado, 350);

    // Venta de 4 uds @ S/ 100 = S/ 400 (S/ 250 efectivo + S/ 150 Yape) + 1 pérdida
    const sale = await commerce.registerSale({
      socioId: norteId.value,
      areaId: norteComun.id,
      fecha: "2026-12-16",
      metodo: "MIXTO",
      efectivoPen: 25000n,
      digitalPen: 15000n,
      deudaPen: 0n,
      items: [{ productId: prod.value.id, quantity: 4, unitPricePen: 10000n }],
      losses: [{ productId: prod.value.id, quantity: 1, motivo: "Merma" }],
      usuarioId: ownerUserId.value,
    });
    assert.ok(isOk(sale));

    // Apertura caja + gasto S/ 50 + entrega acumulada + movimiento bancario
    assert.ok(
      isOk(
        await commerce.recordCashOpening({
          socioId: norteId.value,
          areaId: norteComun.id,
          fecha: "2026-12-16",
          montoPen: 10000n,
          usuarioId: ownerUserId.value,
        }),
      ),
    );
    assert.ok(
      isOk(
        await commerce.recordExpense({
          socioId: norteId.value,
          areaId: norteComun.id,
          fecha: "2026-12-16",
          tipo: "OPERATING",
          detalle: "Flete reparto",
          montoPen: 5000n,
          usuarioId: ownerUserId.value,
        }),
      ),
    );
    const handoff = await commerce.recordCashHandoff({
      socioId: norteId.value,
      areaId: norteComun.id,
      fecha: "2026-12-16",
      efectivoPen: 20000n,
      yapePen: 10000n,
      usuarioId: ownerUserId.value,
    });
    assert.ok(isOk(handoff));
    assert.equal(handoff.value.efectivoDisponibleDespues, 10000n); // apertura 10000 + venta ef 25000 - gasto 5000 - entrega 20000
    assert.equal(handoff.value.yapeDisponibleDespues, 5000n); // venta yape 15000 - entrega 10000

    assert.ok(
      isOk(
        await commerce.recordBankMovement({
          socioId: norteId.value,
          areaId: norteComun.id,
          fecha: "2026-12-16",
          tipo: "INCOME",
          detalle: "Depósito semanal",
          montoPen: 20000n,
          usuarioId: ownerUserId.value,
        }),
      ),
    );

    // Negocio Propio: plantilla + gasto USD congelado (S/ 375) + ingreso S/ 1,000 + presupuesto S/ 400 (>80%)
    const cats = await generic.applyRubroTemplate(norteId.value, nortePropio.id, "servicios");
    assert.ok(isOk(cats));
    const catIng = cats.value.find((c) => c.tipo === "INGRESO")!;
    const catGas = cats.value.find((c) => c.tipo === "GASTO")!;

    await budgets.setBudget({
      socioId: norteId.value,
      areaId: nortePropio.id,
      categoriaId: catGas.id,
      periodo: "2026-12",
      montoPen: 40000n,
    });
    await generic.recordMovement({
      socioId: norteId.value,
      areaId: nortePropio.id,
      fecha: "2026-12-18",
      tipo: "INGRESO",
      categoriaId: catIng.id,
      detalle: "Honorarios proyecto",
      montoPen: 100000n,
      usuarioId: ownerUserId.value,
    });
    await generic.recordMovement({
      socioId: norteId.value,
      areaId: nortePropio.id,
      fecha: "2026-12-19",
      tipo: "GASTO",
      categoriaId: catGas.id,
      detalle: "Licencia cloud USD",
      montoPen: frozenUsdExpense.value.montoPenCents,
      monedaOriginal: "USD",
      montoOriginalCents: 10000n,
      tipoCambio: 3.75,
      usuarioId: ownerUserId.value,
    });

    // 6. Consolidado individual + exportación con marca blanca y mitigación Formula Injection + 0 fuga a Sur
    const reportNorte = await budgets.getConsolidatedReport({
      socioId: norteId.value,
      from: "2026-12-01",
      to: "2026-12-31",
    });
    // Común: ingresos 40000 - costo 24000 (4*6000) - pérdida 6000 (1*6000) - gasto 5000 = +5000
    assert.equal(reportNorte.negocioComun.gananciaNetaPen, 5000n);
    // Propio: 100000 - 37500 = +62500
    assert.equal(reportNorte.negocioPropio.gananciaNetaPen, 62500n);
    assert.equal(reportNorte.consolidado.gananciaConsolidadaPen, 67500n);

    const reportSur = await budgets.getConsolidatedReport({
      socioId: surId.value,
      from: "2026-12-01",
      to: "2026-12-31",
    });
    assert.equal(reportSur.consolidado.ingresosTotalesPen, 0n);
    assert.equal(reportSur.consolidado.gananciaConsolidadaPen, 0n);

    const csvOut = budgets.exportReport("xlsx-csv", reportNorte, brandUpd.value.brand);
    assert.ok(isOk(csvOut));
    assert.ok(csvOut.value.content.includes("Portal Norte Pro"));
    assert.ok(csvOut.value.content.includes("'=CMD|'/C calc'!A0 Distribuidora Norte"));

    const pdfOut = budgets.exportReport("pdf-html", reportNorte, brandUpd.value.brand);
    assert.ok(isOk(pdfOut));
    assert.ok(pdfOut.value.content.toLowerCase().includes("#1d4ed8"));

    // 7. Suspensión atómica revoca sesiones al instante y preserva 100 % de datos al reactivar
    const susp = await suspendSocio.execute({
      socioId: norteId.value,
      platformAdminId,
      motivo: "Revisión administrativa de prueba E2E",
    });
    assert.ok(isOk(susp));
    assert.equal(susp.value.revokedSessions, 1);

    const loginWhileSuspended = await loginUc.execute({
      socioId: norteId.value,
      socioSlug: "norte",
      socioStatus: "SUSPENDIDO",
      email: sNorteRes.value.socio.ownerEmail,
      password: "NorteSecure#2026",
    });
    assert.equal(loginWhileSuspended.ok, false);
    assert.equal(loginWhileSuspended.error.code, "SOCIO_SUSPENDED");

    const react = await reactivateSocio.execute({
      socioId: norteId.value,
      platformAdminId,
      motivo: "Prueba E2E completada",
    });
    assert.ok(isOk(react));
    const reportAfterReactivate = await budgets.getConsolidatedReport({
      socioId: norteId.value,
      from: "2026-12-01",
      to: "2026-12-31",
    });
    assert.equal(reportAfterReactivate.consolidado.gananciaConsolidadaPen, 67500n);

    // 8. MQ-17: Verificación de respaldo lógico (dump de datos + restauración íntegra en instancia limpia)
    const dumpTables = [
      "platform_admin",
      "socio",
      "marca",
      "dominio",
      "area",
      "usuario",
      "producto",
      "venta",
      "venta_item",
      "venta_perdida",
      "gasto",
      "categoria",
      "mov_financiero",
    ] as const;

    const snapshot: Record<string, Record<string, unknown>[]> = {};
    for (const t of dumpTables) {
      const r = await pg.query<Record<string, unknown>>(`SELECT * FROM ${t}`);
      snapshot[t] = r.rows;
    }

    const restoredPg = new PGlite();
    try {
      await runMigrationsOnClient(
        async (sql) => {
          await restoredPg.exec(sql);
        },
        async <T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) => {
          const res = await restoredPg.query(sql, [...params]);
          return { rows: res.rows as T[] };
        },
      );

      for (const t of dumpTables) {
        for (const row of snapshot[t] ?? []) {
          const cols = Object.keys(row);
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
          const values = cols.map((c) => {
            const v = row[c];
            if (v !== null && typeof v === "object" && !(v instanceof Date)) {
              return JSON.stringify(v);
            }
            return v;
          });
          await restoredPg.query(
            `INSERT INTO ${t} (${cols.join(", ")}) VALUES (${placeholders})`,
            values,
          );
        }
      }

      const restoredUow = new PostgresSocioUnitOfWork(new RoleScopedPool(restoredPg, "app_user"));
      const restoredBudgets = new BudgetsAnalyticsUseCases(
        new PgBudgetsAnalyticsRepository(restoredUow),
        [new SpreadsheetReportExporter()],
        () => crypto.randomUUID(),
      );
      const restoredConsolidated = await restoredBudgets.getConsolidatedReport({
        socioId: norteId.value,
        from: "2026-12-01",
        to: "2026-12-31",
      });
      assert.equal(restoredConsolidated.consolidado.gananciaConsolidadaPen, 67500n);
    } finally {
      await restoredPg.close();
    }
  });
});
