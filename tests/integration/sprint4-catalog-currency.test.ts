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
import {
  FreezeCurrencyAmountUseCase,
  SyncDailyExchangeRateUseCase,
} from "../../src/modules/currency/application/currency.use-cases";
import { PgExchangeRateRepository } from "../../src/modules/currency/infrastructure/pg-currency.repository";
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

describe("Integración Sprint 4 — Catálogo Vacío, Ajuste Optimista, Alertas Stock, BCRP y RLS", () => {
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

  it("ajuste optimista 409, alertas stock mínimo auto-resueltas, fallback BCRP y bloqueo platform_admin_db", async () => {
    const bus = new InProcessEventBus();
    const clock = new LimaClock(() => new Date("2026-12-19T16:00:00Z"));
    const createSocio = new CreateSocioUseCase(
      new PgSocioLifecycleRepository(platformPool),
      new ScryptPasswordHasher(),
      bus,
      clock,
      new CryptoIdGenerator(),
    );
    const created = await createSocio.execute({
      nombreComercial: "Socio Gamma",
      slug: "gamma",
      ownerName: "Elena",
      platformAdminId,
      baseDomain: "corporaciongs.com",
    });
    assert.ok(isOk(created));
    const socioId = asTenantId(created.value.socio.id);
    assert.ok(isOk(socioId));

    const catalog = new AreasCatalogUseCases(
      new PgAreasCatalogRepository(uow),
      bus,
      clock,
      () => crypto.randomUUID(),
    );
    const areas = await catalog.listAreas(socioId.value);
    const comun = areas.find((a) => a.tipo === "COMUN")!;

    // Crear producto con stock 15 y mínimo 10 (sin alerta)
    const prodRes = await catalog.createProduct({
      socioId: socioId.value,
      areaId: comun.id,
      codigo: "P001",
      nombre: "Producto Gamma",
      stockInicial: 15,
      precioVenta: 20,
      precioCompra: 12,
      stockMinimo: 10,
    });
    assert.ok(isOk(prodRes));
    assert.equal((await catalog.listActiveAlerts(socioId.value, comun.id)).length, 0);

    // Editar precios NO altera stock (RN-007)
    const edited = await catalog.updateProductPrices({
      socioId: socioId.value,
      areaId: comun.id,
      productId: prodRes.value.id,
      nombre: "Producto Gamma Plus",
      precioVenta: 25,
      precioCompra: 13,
      stockMinimo: 10,
      activo: true,
    });
    assert.ok(isOk(edited));
    assert.equal(edited.value.stock, 15);
    assert.equal(edited.value.precioVentaPen, 2500n);

    // Obtener userId del dueño
    const ownerRows = await uow.run(socioId.value, (tx) =>
      tx.query<{ id: string }>("SELECT id FROM usuario LIMIT 1"),
    );
    const ownerId = asUserId(ownerRows.rows[0]!.id);
    assert.ok(isOk(ownerId));

    // Ajuste optimista con expectedStock incorrecto -> Conflict 409
    const stale = await catalog.adjustStockOptimistic({
      socioId: socioId.value,
      areaId: comun.id,
      productId: prodRes.value.id,
      expectedStock: 99,
      newStock: 5,
      motivo: "Conteo",
      usuarioId: ownerId.value,
    });
    assert.ok(isErr(stale));
    assert.equal(stale.error.httpStatus, 409);

    // Ajuste válido a stock 8 (<= 10) -> dispara alerta activa + trazabilidad
    const lowered = await catalog.adjustStockOptimistic({
      socioId: socioId.value,
      areaId: comun.id,
      productId: prodRes.value.id,
      expectedStock: 15,
      newStock: 8,
      motivo: "Conteo físico semanal",
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(lowered));
    assert.equal((await catalog.listActiveAlerts(socioId.value, comun.id)).length, 1);

    // Ajuste a stock 25 (> 10) -> resuelve alerta automáticamente
    const raised = await catalog.adjustStockOptimistic({
      socioId: socioId.value,
      areaId: comun.id,
      productId: prodRes.value.id,
      expectedStock: 8,
      newStock: 25,
      motivo: "Reabastecimiento manual",
      usuarioId: ownerId.value,
    });
    assert.ok(isOk(raised));
    assert.equal((await catalog.listActiveAlerts(socioId.value, comun.id)).length, 0);
    assert.equal((await catalog.listAdjustments(socioId.value, comun.id)).length, 2);

    // Tipo de cambio BCRP con fallback fin de semana (sábado usa viernes)
    const rateRepo = new PgExchangeRateRepository(appPool);
    const syncFri = new SyncDailyExchangeRateUseCase(
      { async fetchDailyRate() { return { fecha: "2026-12-18", compra: 3.72, venta: 3.75, fuente: "BCRP" }; } },
      rateRepo,
      clock,
    );
    await syncFri.execute("2026-12-18");

    const syncSat = new SyncDailyExchangeRateUseCase(
      { async fetchDailyRate() { return null; } },
      rateRepo,
      clock,
    );
    const satFallback = await syncSat.execute("2026-12-19");
    assert.equal(satFallback?.fecha, "2026-12-18");
    assert.equal(satFallback?.venta, 3.75);

    const freezeUc = new FreezeCurrencyAmountUseCase(rateRepo, clock);
    const frozen = await freezeUc.execute({ amountMajor: 100, currency: "USD" }, "2026-12-19");
    assert.ok(isOk(frozen));
    assert.equal(frozen.value.montoPenCents, 37500n);

    // MQ-02: platform_admin_db bloqueado en stock_ajuste y stock_alerta
    await assert.rejects(
      () => platformPool.query("SELECT * FROM stock_ajuste"),
      (e: { code?: string }) => e.code === "42501",
    );
    await assert.rejects(
      () => platformPool.query("SELECT * FROM stock_alerta"),
      (e: { code?: string }) => e.code === "42501",
    );
  });
});
