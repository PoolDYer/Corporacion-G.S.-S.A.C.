import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CatalogMetricsService } from "../../../src/modules/areas-catalog/public-api";
import { CurrencyConversionService } from "../../../src/modules/currency/public-api";
import { BcrpExchangeRateAcl } from "../../../src/modules/currency/infrastructure/pg-currency.repository";
import { asAreaId, asTenantId, isErr, isOk } from "../../../src/shared-kernel";

describe("CatalogMetricsService y CurrencyConversionService + BCRP ACL (RN-010..013, RN-030)", () => {
  it("calcula CAPITAL, INVERSION y GANANCIA proyectada y marca parcial cuando falta costo", () => {
    const tid = asTenantId("550e8400-e29b-41d4-a716-446655440000");
    const aid = asAreaId("550e8400-e29b-41d4-a716-446655440001");
    assert.ok(isOk(tid) && isOk(aid));

    const summary = CatalogMetricsService.summarize([
      {
        id: "p1",
        socioId: tid.value,
        areaId: aid.value,
        codigo: "P001",
        nombre: "Afeitador",
        unidadMedida: "UND",
        stock: 100,
        precioVentaPen: 800n,
        precioCompraPen: 500n,
        costoPromedioPen: 500n,
        stockMinimo: 10,
        activo: true,
      },
      {
        id: "p2",
        socioId: tid.value,
        areaId: aid.value,
        codigo: "P002",
        nombre: "Sin Costo",
        unidadMedida: "UND",
        stock: 10,
        precioVentaPen: 1000n,
        precioCompraPen: null,
        costoPromedioPen: 0n,
        stockMinimo: 5,
        activo: true,
      },
    ]);

    assert.equal(summary.capitalTotalPen, 90000n); // 80000 + 10000
    assert.equal(summary.inversionTotalPen, 50000n);
    assert.equal(summary.gananciaProyectadaTotalPen, 30000n); // 80000 - 50000 (solo con costo conocido)
    assert.equal(summary.inversionParcial, true);
  });

  it("congela USD -> PEN con tipo de cambio BCRP o manual y maneja 'n.d.' del BCRP", async () => {
    const frozen = CurrencyConversionService.freeze(
      { amountMajor: 50, currency: "USD" },
      { fecha: "2026-12-18", compra: 3.72, venta: 3.745, fuente: "BCRP" },
    );
    assert.ok(isOk(frozen));
    assert.equal(frozen.value.montoOriginalCents, 5000n);
    assert.equal(frozen.value.montoPenCents, 18725n);

    // Sin tipo de cambio y sin manual -> error de validación
    assert.ok(isErr(CurrencyConversionService.freeze({ amountMajor: 50, currency: "USD" }, null)));

    // ACL BCRP válido y fin de semana ('n.d.')
    const okAcl = new BcrpExchangeRateAcl(async () =>
      new Response(JSON.stringify({ periods: [{ values: ["3.715", "3.740"] }] }), { status: 200 }),
    );
    const parsed = await okAcl.fetchDailyRate("2026-12-18");
    assert.deepEqual(parsed, { fecha: "2026-12-18", compra: 3.715, venta: 3.74, fuente: "BCRP" });

    const ndAcl = new BcrpExchangeRateAcl(async () =>
      new Response(JSON.stringify({ periods: [{ values: ["n.d.", "n.d."] }] }), { status: 200 }),
    );
    assert.equal(await ndAcl.fetchDailyRate("2026-12-19"), null);
  });
});
