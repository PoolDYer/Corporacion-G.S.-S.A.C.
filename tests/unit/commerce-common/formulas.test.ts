import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CommerceFormulaService } from "../../../src/modules/commerce-common/public-api";
import { InterestBps, isOk } from "../../../src/shared-kernel";

describe("CommerceFormulaService — fórmulas financieras exactas (RN-014 a RN-028, MQ-06)", () => {
  it("reproduce exactamente las fórmulas de caja diaria (2225 - 235 - 33 - 10 = 1947) y semanal (8060 - 235 - 33 = 7792; neta 7637)", () => {
    const daily = CommerceFormulaService.computeCashSummary({
      period: "day",
      subtotalFacturacionPen: 222500n,
      pagosDigitalesPen: 23500n,
      gastosOperativosPen: 3300n,
      gastosFijosPen: 0n,
      deudasPen: 1000n,
      aperturasPen: 10000n,
      depositosPen: 0n,
      entregasFisicasPen: 5000n,
    });
    assert.equal(daily.totalCajaEjemploPen, 194700n);
    assert.equal(daily.cajaNetaPen, 194700n);
    assert.equal(daily.disponibleCajaPen, 199700n);

    const weekly = CommerceFormulaService.computeCashSummary({
      period: "week",
      subtotalFacturacionPen: 806000n,
      pagosDigitalesPen: 23500n,
      gastosOperativosPen: 3300n,
      gastosFijosPen: 15500n,
      deudasPen: 0n,
      aperturasPen: 0n,
      depositosPen: 0n,
      entregasFisicasPen: 0n,
    });
    assert.equal(weekly.totalCajaEjemploPen, 779200n);
    assert.equal(weekly.cajaNetaPen, 763700n);
  });

  it("calcula financiamiento al contado (saldo 0) y a crédito 2 % (200 -> 204)", () => {
    const cash = CommerceFormulaService.computeReceiptFinancing({
      costoPedidoPen: 20000n,
      modalidad: "CONTADO",
      interesBps: InterestBps.defaultCommonBusiness(),
      pagoInicialPen: 0n,
    });
    assert.ok(isOk(cash));
    assert.equal(cash.value.saldoPen, 0n);

    const credit = CommerceFormulaService.computeReceiptFinancing({
      costoPedidoPen: 20000n,
      modalidad: "CREDITO",
      interesBps: InterestBps.defaultCommonBusiness(),
      pagoInicialPen: 0n,
    });
    assert.ok(isOk(credit));
    assert.equal(credit.value.deudaInicialPen, 20400n);
    assert.equal(credit.value.saldoPen, 20400n);
  });

  it("calcula Cuenta Corriente TOTAL SEMANAL (2800 - 130 = 2670) y TOTAL ACUMULADO (5340)", () => {
    const bank = CommerceFormulaService.computeBankAccumulated([
      { weekFrom: "2026-12-07", weekTo: "2026-12-13", subtotalIngresosPen: 280000n, subtotalRetirosPen: 13000n },
      { weekFrom: "2026-12-14", weekTo: "2026-12-20", subtotalIngresosPen: 280000n, subtotalRetirosPen: 13000n },
    ]);
    assert.equal(bank[0]?.totalSemanalPen, 267000n);
    assert.equal(bank[0]?.totalAcumuladoPen, 267000n);
    assert.equal(bank[1]?.totalAcumuladoPen, 534000n);
  });

  it("calcula Ganancias exactas y marca pendiente si faltan costos históricos (RN-028)", () => {
    const exact = CommerceFormulaService.computeProfits({
      totalVentasPen: 100000n,
      costoHistoricoVendidoPen: 60000n,
      gastosOperativosPen: 5000n,
      gastosFijosPen: 10000n,
      costoHistoricoPerdidasPen: 2000n,
      valorVentaPerdidasPen: 3500n,
      missingHistoricalCostCount: 0,
    });
    assert.equal(exact.pendienteVerificacionCostos, false);
    assert.equal(exact.gananciaNetaPen, 23000n);
    assert.equal(exact.margenNetoPct, 23);

    const pending = CommerceFormulaService.computeProfits({
      totalVentasPen: 100000n,
      costoHistoricoVendidoPen: 60000n,
      gastosOperativosPen: 5000n,
      gastosFijosPen: 10000n,
      costoHistoricoPerdidasPen: 0n,
      valorVentaPerdidasPen: 0n,
      missingHistoricalCostCount: 1,
    });
    assert.equal(pending.pendienteVerificacionCostos, true);
    assert.equal(pending.gananciaNetaPen, null);
  });
});
