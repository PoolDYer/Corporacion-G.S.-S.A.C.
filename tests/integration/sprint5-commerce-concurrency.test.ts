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
  isErr,
  isOk,
  type ITransactionContext,
  type QueryResultRow,
} from "../../src/shared-kernel";
import { ScryptPasswordHasher } from "../../src/infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../../src/infrastructure/db/pg-socio-unit-of-work";
import type { SqlConnectionPool } from "../../src/infrastructure/db/types";
import { AreasCatalogUseCases } from "../../src/modules/areas-catalog/application/use-cases/areas-catalog.use-cases";
import { PgAreasCatalogRepository } from "../../src/modules/areas-catalog/infrastructure/pg/pg-areas-catalog.repository";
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

describe("Integración Sprint 5 — Motor Negocio Común, Concurrencia y RLS (MQ-01, MQ-02, MQ-06, MQ-07)", () => {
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

  it("flujo completo Negocio Común + 10 ventas concurrentes + entregas caja + financiamiento + bloqueo Admin", async () => {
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
      nombreComercial: "Comercial Delta",
      slug: "delta",
      ownerName: "Roberto",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(sRes));
    const socioId = asTenantId(sRes.value.socio.id);
    assert.ok(isOk(socioId));

    const catalog = new AreasCatalogUseCases(new PgAreasCatalogRepository(uow), bus, clock, () => crypto.randomUUID());
    const commerce = new CommerceCommonUseCases(new PgCommerceRepository(uow), bus, clock, () => crypto.randomUUID());
    const areas = await catalog.listAreas(socioId.value);
    const comun = areas.find((a) => a.tipo === "COMUN")!;
    const ownerRow = await uow.run(socioId.value, (tx) => tx.query<{ id: string }>("SELECT id FROM usuario LIMIT 1"));
    const ownerId = asUserId(ownerRow.rows[0]!.id);
    assert.ok(isOk(ownerId));

    // Crear producto con stock 0, precio venta S/ 10, compra S/ 5
    const p = await catalog.createProduct({
      socioId: socioId.value,
      areaId: comun.id,
      codigo: "P001",
      nombre: "Afeitador",
      stockInicial: 0,
      precioVenta: 10,
      precioCompra: 5,
    });
    assert.ok(isOk(p));

    // 1. Entrada a crédito de 40 unidades (costo S/ 200 -> deuda S/ 204 con 2 %)
    const receipt = await commerce.registerReceipt({
      socioId: socioId.value,
      areaId: comun.id,
      fecha: "2026-12-15",
      modalidad: "CREDITO",
      items: [{ productId: p.value.id, quantity: 40 }],
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(receipt));
    assert.equal(receipt.value.deudaInicialPen, 20400n);
    assert.equal(receipt.value.saldoPen, 20400n);

    // Abono con fecha anterior al crédito -> rechazado
    assert.ok(
      isErr(
        await commerce.recordFinancingPayment({
          socioId: socioId.value,
          areaId: comun.id,
          entradaId: receipt.value.entradaId,
          fecha: "2026-12-14",
          montoPen: 5000n,
          usuarioId: ownerId.value,
        }),
      ),
    );
    // Abono válido S/ 100 -> saldo S/ 104
    const pay1 = await commerce.recordFinancingPayment({
      socioId: socioId.value,
      areaId: comun.id,
      entradaId: receipt.value.entradaId,
      fecha: "2026-12-16",
      montoPen: 10000n,
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(pay1));
    assert.equal(pay1.value.saldoRestantePen, 10400n);

    // 2. Venta con pérdidas (2 vendidas + 1 perdida = -3 stock -> 37) + idempotencia
    const sale1 = await commerce.registerSale({
      socioId: socioId.value,
      areaId: comun.id,
      idempotencyKey: "sale-key-1",
      fecha: "2026-12-18",
      metodo: "MIXTO",
      efectivoPen: 1200n,
      digitalPen: 800n,
      deudaPen: 0n,
      items: [{ productId: p.value.id, quantity: 2, unitPricePen: 1000n }],
      losses: [{ productId: p.value.id, quantity: 1, motivo: "Empaque roto" }],
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(sale1));
    assert.equal(sale1.value.deduplicated, false);

    // Reintento con misma idempotencyKey -> deduplicado, no descuenta stock otra vez
    const retry1 = await commerce.registerSale({
      socioId: socioId.value,
      areaId: comun.id,
      idempotencyKey: "sale-key-1",
      fecha: "2026-12-18",
      metodo: "MIXTO",
      efectivoPen: 1200n,
      digitalPen: 800n,
      deudaPen: 0n,
      items: [{ productId: p.value.id, quantity: 2, unitPricePen: 1000n }],
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(retry1));
    assert.equal(retry1.value.deduplicated, true);

    // 3. Concurrencia MQ-07: reducir stock a 3 y lanzar 10 ventas simultáneas de 1 unidad
    await catalog.adjustStockOptimistic({
      socioId: socioId.value,
      areaId: comun.id,
      productId: p.value.id,
      expectedStock: 37,
      newStock: 3,
      motivo: "Preparar prueba concurrencia",
      usuarioId: ownerId.value,
    });
    const concurrentResults = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        commerce.registerSale({
          socioId: socioId.value,
          areaId: comun.id,
          idempotencyKey: `conc-${idx}`,
          fecha: "2026-12-19",
          metodo: "EFECTIVO",
          efectivoPen: 1000n,
          digitalPen: 0n,
          deudaPen: 0n,
          items: [{ productId: p.value.id, quantity: 1, unitPricePen: 1000n }],
          usuarioId: ownerId.value,
        }),
      ),
    );
    const succeeded = concurrentResults.filter((r) => r.ok).length;
    const failed = concurrentResults.filter((r) => !r.ok).length;
    assert.equal(succeeded, 3);
    assert.equal(failed, 7);

    const prodsAfter = await catalog.listProductsWithMetrics(socioId.value, comun.id);
    assert.equal(prodsAfter.products[0]?.stock, 0);

    // 4. Apertura única + gasto + entregas acumuladas efectivo y Yape (serializadas)
    assert.ok(isOk(await commerce.recordCashOpening({ socioId: socioId.value, areaId: comun.id, fecha: "2026-12-19", montoPen: 5000n, usuarioId: ownerId.value })));
    assert.ok(isErr(await commerce.recordCashOpening({ socioId: socioId.value, areaId: comun.id, fecha: "2026-12-19", montoPen: 5000n, usuarioId: ownerId.value })));
    await commerce.recordExpense({ socioId: socioId.value, areaId: comun.id, fecha: "2026-12-19", tipo: "OPERATING", detalle: "Pasaje", montoPen: 1000n, usuarioId: ownerId.value });
    // Efectivo acumulado = 5000 apertura + 1200 + 3000 ventas - 1000 gasto = 8200; Yape = 800
    const handoff = await commerce.recordCashHandoff({
      socioId: socioId.value,
      areaId: comun.id,
      fecha: "2026-12-19",
      efectivoPen: 8000n,
      yapePen: 800n,
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(handoff));
    assert.equal(handoff.value.efectivoDisponibleDespues, 200n);
    assert.equal(handoff.value.yapeDisponibleDespues, 0n);

    // Intentar entregar más efectivo o Yape del disponible -> rechazado 422
    assert.ok(
      isErr(
        await commerce.recordCashHandoff({
          socioId: socioId.value,
          areaId: comun.id,
          fecha: "2026-12-19",
          efectivoPen: 500n,
          yapePen: 0n,
          usuarioId: ownerId.value,
        }),
      ),
    );

    // 5. Cuenta corriente y dashboard de ganancias
    await commerce.recordBankMovement({ socioId: socioId.value, areaId: comun.id, fecha: "2026-12-18", tipo: "INCOME", detalle: "Depósito", montoPen: 10000n, usuarioId: ownerId.value });
    await commerce.recordBankMovement({ socioId: socioId.value, areaId: comun.id, fecha: "2026-12-19", tipo: "WITHDRAWAL", detalle: "Retiro", montoPen: 2500n, usuarioId: ownerId.value });
    const dash = await commerce.getDashboard({ socioId: socioId.value, areaId: comun.id, period: "week", isoDate: "2026-12-19" });
    assert.equal(dash.bankWeeks[0]?.totalSemanalPen, 7500n);
    // Ventas semana = 2000 + 3000 = 5000; costo vendido = 5*500 = 2500; gasto op = 1000; costo perdida = 1*500 = 500 -> ganancia = 1000
    assert.equal(dash.profits.pendienteVerificacionCostos, false);
    assert.equal(dash.profits.gananciaNetaPen, 1000n);

    // 6. MQ-02: platform_admin_db bloqueado en TODAS las tablas de commerce-common
    for (const table of ["venta", "entrada", "pago_financiamiento", "gasto", "entrega_caja", "mov_banco", "audit_log"]) {
      await assert.rejects(
        () => platformPool.query(`SELECT * FROM ${table}`),
        (e: { code?: string }) => e.code === "42501",
      );
    }
  });
});
