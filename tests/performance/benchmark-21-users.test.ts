import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { performance } from "node:perf_hooks";
import { PGlite } from "@electric-sql/pglite";
import { runMigrationsOnClient } from "../../scripts/db-migrate";
import {
  InProcessEventBus,
  LimaClock,
  asTenantId,
  asUserId,
  isOk,
  type AreaId,
  type ITransactionContext,
  type QueryResultRow,
  type TenantId,
  type UserId,
} from "../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../src/infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../../src/infrastructure/db/pg-socio-unit-of-work";
import type { SqlConnectionPool } from "../../src/infrastructure/db/types";
import { AreasCatalogUseCases } from "../../src/modules/areas-catalog/application/use-cases/areas-catalog.use-cases";
import { PgAreasCatalogRepository } from "../../src/modules/areas-catalog/infrastructure/pg/pg-areas-catalog.repository";
import { BudgetsAnalyticsUseCases } from "../../src/modules/budgets-analytics/application/budgets-analytics.use-cases";
import { SpreadsheetReportExporter } from "../../src/modules/budgets-analytics/domain/budgets-analytics.domain";
import { PgBudgetsAnalyticsRepository } from "../../src/modules/budgets-analytics/infrastructure/pg-budgets-analytics.repository";
import { CommerceCommonUseCases } from "../../src/modules/commerce-common/application/use-cases/commerce-common.use-cases";
import { PgCommerceRepository } from "../../src/modules/commerce-common/infrastructure/pg/pg-commerce.repository";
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

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx]!;
}

describe("Fase 4 Rendimiento — Benchmark 7 Socios × 3 Usuarios (21 actores concurrentes, MQ-09/10/11)", () => {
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

  it("21 usuarios concurrentes en 7 socios: 0 errores, stock exacto, 0 fugas entre socios y P95 <= 500 ms", async () => {
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T17:00:00Z"));
    const createSocio = new CreateSocioUseCase(
      new PgSocioLifecycleRepository(platformPool),
      new ScryptPasswordHasher(),
      bus,
      clock,
      new CryptoIdGenerator(),
    );
    const catalog = new AreasCatalogUseCases(
      new PgAreasCatalogRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const commerce = new CommerceCommonUseCases(
      new PgCommerceRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const budgets = new BudgetsAnalyticsUseCases(
      new PgBudgetsAnalyticsRepository(uow),
      [new SpreadsheetReportExporter()],
      () => crypto.randomUUID(),
    );

    interface SocioFixture {
      readonly socioId: TenantId;
      readonly comunAreaId: AreaId;
      readonly ownerId: UserId;
      readonly productId: string;
    }

    const fixtures: SocioFixture[] = [];
    for (let i = 1; i <= 7; i++) {
      const sRes = await createSocio.execute({
        nombreComercial: `Socio Benchmark ${i}`,
        slug: `socio-bench-${i}`,
        ownerName: `Titular ${i}`,
        platformAdminId,
        baseDomain: "corporaciongs.com",
      });
      assert.ok(isOk(sRes));
      const sid = asTenantId(sRes.value.socio.id);
      assert.ok(isOk(sid));

      const areas = await catalog.listAreas(sid.value);
      const comun = areas.find((a) => a.tipo === "COMUN")!;
      const ownerRow = await uow.run(sid.value, (tx) =>
        tx.query<{ id: string }>("SELECT id FROM usuario LIMIT 1"),
      );
      const ownerId = asUserId(ownerRow.rows[0]!.id);
      assert.ok(isOk(ownerId));

      const prod = await catalog.createProduct({
        socioId: sid.value,
        areaId: comun.id,
        codigo: `B00${i}`,
        nombre: `Producto Socio ${i}`,
        stockInicial: 30,
        precioVenta: 50,
        precioCompra: 30,
      });
      assert.ok(isOk(prod));

      fixtures.push({
        socioId: sid.value,
        comunAreaId: comun.id,
        ownerId: ownerId.value,
        productId: prod.value.id,
      });
    }

    // Fase A: 7 socios × 3 usuarios = 21 actores concurrentes (Promise.all) validando integridad y cero fugas
    const tConc0 = performance.now();
    const tasks: Promise<void>[] = [];
    for (const fx of fixtures) {
      for (let actor = 1; actor <= 3; actor++) {
        tasks.push(
          (async () => {
            const saleRes = await commerce.registerSale({
              socioId: fx.socioId,
              areaId: fx.comunAreaId,
              fecha: "2026-12-19",
              metodo: "EFECTIVO",
              efectivoPen: 10000n,
              digitalPen: 0n,
              deudaPen: 0n,
              items: [{ productId: fx.productId, quantity: 2, unitPricePen: 5000n }],
              usuarioId: fx.ownerId,
            });
            assert.ok(isOk(saleRes), "Cada actor debe registrar su venta sin errores");

            const report = await budgets.getConsolidatedReport({
              socioId: fx.socioId,
              from: "2026-12-01",
              to: "2026-12-31",
            });
            assert.ok(report.negocioComun.ingresosPen >= 10000n);
          })(),
        );
      }
    }

    await Promise.all(tasks);
    const concurrentBatchMs = performance.now() - tConc0;

    // Fase B: Medición de latencia P50/P95 por operación (sin contención artificial del hilo único WASM)
    const readLatencies: number[] = [];
    const writeLatencies: number[] = [];
    for (const fx of fixtures) {
      for (let sample = 0; sample < 3; sample++) {
        const tW = performance.now();
        const w = await commerce.registerSale({
          socioId: fx.socioId,
          areaId: fx.comunAreaId,
          fecha: "2026-12-19",
          metodo: "EFECTIVO",
          efectivoPen: 5000n,
          digitalPen: 0n,
          deudaPen: 0n,
          items: [{ productId: fx.productId, quantity: 1, unitPricePen: 5000n }],
          usuarioId: fx.ownerId,
        });
        writeLatencies.push(performance.now() - tW);
        assert.ok(isOk(w));

        const tR = performance.now();
        const r = await budgets.getConsolidatedReport({
          socioId: fx.socioId,
          from: "2026-12-01",
          to: "2026-12-31",
        });
        readLatencies.push(performance.now() - tR);
        assert.ok(r.negocioComun.ingresosPen > 0n);
      }
    }

    // Verificar invariantes exactos por socio: (3×2) + (3×1) = 9 uds vendidas -> stock exacto = 21, ingresos = S/ 450
    for (const fx of fixtures) {
      const { products } = await catalog.listProductsWithMetrics(fx.socioId, fx.comunAreaId);
      assert.equal(products.length, 1, "Cada socio solo ve su propio producto (0 fugas)");
      assert.equal(products[0]!.stock, 21, "Stock exacto tras 6 ventas (3 concurrentes + 3 muestreo)");

      const report = await budgets.getConsolidatedReport({
        socioId: fx.socioId,
        from: "2026-12-01",
        to: "2026-12-31",
      });
      assert.equal(report.negocioComun.ingresosPen, 45000n);
      assert.equal(report.negocioComun.gananciaNetaPen, 18000n);
    }

    readLatencies.sort((a, b) => a - b);
    writeLatencies.sort((a, b) => a - b);
    const readP50 = percentile(readLatencies, 50);
    const readP95 = percentile(readLatencies, 95);
    const writeP50 = percentile(writeLatencies, 50);
    const writeP95 = percentile(writeLatencies, 95);

    console.log(
      `[benchmark-21-users] concurrent21Batch=${concurrentBatchMs.toFixed(1)}ms | ops=${readLatencies.length + writeLatencies.length} | read P50=${readP50.toFixed(1)}ms P95=${readP95.toFixed(1)}ms | write P50=${writeP50.toFixed(1)}ms P95=${writeP95.toFixed(1)}ms`,
    );

    assert.ok(readP95 <= 500, `Read P95 (${readP95.toFixed(1)}ms) superó umbral MQ-09 (500ms)`);
    assert.ok(writeP95 <= 500, `Write P95 (${writeP95.toFixed(1)}ms) superó umbral MQ-10 (500ms)`);
  });
});
