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
import { BudgetsAnalyticsUseCases } from "../../src/modules/budgets-analytics/application/budgets-analytics.use-cases";
import {
  BrandedPdfHtmlExporter,
  SpreadsheetReportExporter,
} from "../../src/modules/budgets-analytics/domain/budgets-analytics.domain";
import { PgBudgetsAnalyticsRepository } from "../../src/modules/budgets-analytics/infrastructure/pg-budgets-analytics.repository";
import { CommerceCommonUseCases } from "../../src/modules/commerce-common/application/use-cases/commerce-common.use-cases";
import { PgCommerceRepository } from "../../src/modules/commerce-common/infrastructure/pg/pg-commerce.repository";
import { GenericBusinessUseCases } from "../../src/modules/generic-business/application/generic-business.use-cases";
import { PgGenericBusinessRepository } from "../../src/modules/generic-business/infrastructure/pg-generic-business.repository";
import { CreateSocioUseCase } from "../../src/modules/platform-admin/application/use-cases/create-socio.use-case";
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

describe("Integración Sprint 6 — Negocio Propio Kárdex, Presupuestos 80/100 %, Consolidado y RLS", () => {
  let pg: PGlite;
  let appPool: SqlConnectionPool;
  let platformPool: SqlConnectionPool;
  let uow: PostgresSocioUnitOfWork;
  let platformAdminId: string;

  before(async () => {
    pg = new PGlite();
    await runMigrationsOnClient(
      async (sql) => { await pg.exec(sql); },
      async <T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []) => {
        const res = await pg.query(sql, [...params]);
        return { rows: res.rows as T[] };
      },
    );
    platformAdminId = crypto.randomUUID();
    await pg.query(
      "INSERT INTO platform_admin(id, name, email, password_hash, active) VALUES ($1, 'Admin', 'admin@gs.local', 'scrypt:a:b', true)",
      [platformAdminId],
    );
    appPool = new RoleScopedPool(pg, "app_user");
    platformPool = new RoleScopedPool(pg, "platform_admin_db");
    uow = new PostgresSocioUnitOfWork(appPool);
  });

  after(async () => {
    await pg.close();
  });

  it("Kárdex CPP, presupuestos 80 % y 100 %, consolidado Común+Propio privado por socio y bloqueo Admin", async () => {
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T16:00:00Z"));
    const createSocio = new CreateSocioUseCase(
      new PgSocioLifecycleRepository(platformPool),
      new ScryptPasswordHasher(),
      bus,
      clock,
      new CryptoIdGenerator(),
    );
    const sRes = await createSocio.execute({
      nombreComercial: "Grupo Épsilon",
      slug: "epsilon",
      ownerName: "Sofía",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(sRes));
    const socioId = asTenantId(sRes.value.socio.id);
    assert.ok(isOk(socioId));

    const catalog = new AreasCatalogUseCases(new PgAreasCatalogRepository(uow), bus, clock, () => crypto.randomUUID());
    const commerce = new CommerceCommonUseCases(new PgCommerceRepository(uow), bus, clock, () => crypto.randomUUID());
    const generic = new GenericBusinessUseCases(new PgGenericBusinessRepository(uow), bus, clock, () => crypto.randomUUID());
    const budgets = new BudgetsAnalyticsUseCases(
      new PgBudgetsAnalyticsRepository(uow),
      [new SpreadsheetReportExporter(), new BrandedPdfHtmlExporter()],
      () => crypto.randomUUID(),
    );

    const areas = await catalog.listAreas(socioId.value);
    const comun = areas.find((a) => a.tipo === "COMUN")!;
    const propio = areas.find((a) => a.tipo === "PROPIO")!;
    const ownerRow = await uow.run(socioId.value, (tx) => tx.query<{ id: string }>("SELECT id FROM usuario LIMIT 1"));
    const ownerId = asUserId(ownerRow.rows[0]!.id);
    assert.ok(isOk(ownerId));

    // Negocio Común: producto 10@20 venta / 10 compra -> vende 5 = S/ 100 ingresos, S/ 50 costo -> ganancia S/ 50
    const pComun = await catalog.createProduct({
      socioId: socioId.value,
      areaId: comun.id,
      codigo: "C001",
      nombre: "Item Común",
      stockInicial: 10,
      precioVenta: 20,
      precioCompra: 10,
    });
    assert.ok(isOk(pComun));
    await commerce.registerSale({
      socioId: socioId.value,
      areaId: comun.id,
      fecha: "2026-12-15",
      metodo: "EFECTIVO",
      efectivoPen: 10000n,
      digitalPen: 0n,
      deudaPen: 0n,
      items: [{ productId: pComun.value.id, quantity: 5, unitPricePen: 2000n }],
      usuarioId: ownerId.value,
    });

    // Negocio Propio: plantilla restaurante + Kárdex CPP + Presupuesto S/ 1,000
    const cats = await generic.applyRubroTemplate(socioId.value, propio.id, "restaurante");
    assert.ok(isOk(cats));
    const catIng = cats.value.find((c) => c.tipo === "INGRESO")!;
    const catGas = cats.value.find((c) => c.tipo === "GASTO")!;

    const pPropio = await catalog.createProduct({
      socioId: socioId.value,
      areaId: propio.id,
      codigo: "R001",
      nombre: "Insumo Cocina",
      stockInicial: 10,
      precioVenta: 40,
      precioCompra: 20,
    });
    assert.ok(isOk(pPropio));

    // Entrada Kárdex 10@30 -> 20@25 (CPP exacto)
    const kIn = await generic.recordKardex({
      socioId: socioId.value,
      areaId: propio.id,
      productoId: pPropio.value.id,
      fecha: "2026-12-16",
      tipo: "ENTRADA",
      cantidad: 10,
      costoUnitarioPen: 3000n,
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(kIn));
    assert.equal(kIn.value.newStock, 20);
    assert.equal(kIn.value.newAvgCostPen, 2500n);

    // Presupuesto mensual S/ 1,000 en categoría de gasto
    assert.ok(
      isOk(
        await budgets.setBudget({
          socioId: socioId.value,
          areaId: propio.id,
          categoriaId: catGas.id,
          periodo: "2026-12",
          montoPen: 100000n,
        }),
      ),
    );

    // Ingreso S/ 2,000 y Gasto S/ 820 -> dispara WARNING_80
    await generic.recordMovement({
      socioId: socioId.value,
      areaId: propio.id,
      fecha: "2026-12-17",
      tipo: "INGRESO",
      categoriaId: catIng.id,
      detalle: "Ventas salón",
      montoPen: 200000n,
      usuarioId: ownerId.value,
    });
    await generic.recordMovement({
      socioId: socioId.value,
      areaId: propio.id,
      fecha: "2026-12-18",
      tipo: "GASTO",
      categoriaId: catGas.id,
      detalle: "Insumos semana 1",
      montoPen: 82000n,
      usuarioId: ownerId.value,
    });
    const eval80 = await budgets.evaluateBudgets(socioId.value, propio.id, "2026-12");
    assert.equal(eval80[0]?.nivel, "WARNING_80");
    assert.equal(eval80[0]?.porcentaje, 82);

    // Gasto adicional S/ 200 -> total S/ 1,020 -> dispara EXCEEDED_100
    await generic.recordMovement({
      socioId: socioId.value,
      areaId: propio.id,
      fecha: "2026-12-19",
      tipo: "GASTO",
      categoriaId: catGas.id,
      detalle: "Insumos semana 2",
      montoPen: 20000n,
      usuarioId: ownerId.value,
    });
    const eval100 = await budgets.evaluateBudgets(socioId.value, propio.id, "2026-12");
    assert.equal(eval100[0]?.nivel, "EXCEEDED_100");

    // Consolidado individual del socio: Común (+5000) + Propio (200000 - 102000 = +98000) = +103000
    const consolidated = await budgets.getConsolidatedReport({
      socioId: socioId.value,
      from: "2026-12-01",
      to: "2026-12-31",
    });
    assert.equal(consolidated.negocioComun.gananciaNetaPen, 5000n);
    assert.equal(consolidated.negocioPropio.gananciaNetaPen, 98000n);
    assert.equal(consolidated.consolidado.gananciaConsolidadaPen, 103000n);

    // MQ-02: platform_admin_db bloqueado en TODAS las nuevas tablas
    for (const table of ["categoria", "mov_financiero", "kardex", "presupuesto", "presupuesto_alerta", "google_conexion"]) {
      await assert.rejects(
        () => platformPool.query(`SELECT * FROM ${table}`),
        (e: { code?: string }) => e.code === "42501",
      );
    }
  });
});
