import {
  InterestBps,
  MoneyCents,
  ValidationError,
  err,
  ok,
  type CurrencyCode,
  type Result,
} from "../../../../shared-kernel";

export interface SaleLineInput {
  readonly productId: string;
  readonly quantity: number;
  readonly unitPricePen: bigint;
}

export interface SaleLossInput {
  readonly productId: string;
  readonly quantity: number;
  readonly motivo: string;
}

export interface CashSummaryInput {
  readonly period: "day" | "week" | "month";
  readonly subtotalFacturacionPen: bigint;
  readonly pagosDigitalesPen: bigint;
  readonly gastosOperativosPen: bigint;
  readonly gastosFijosPen: bigint;
  readonly deudasPen: bigint;
  readonly aperturasPen: bigint;
  readonly depositosPen: bigint;
  readonly entregasFisicasPen: bigint;
}

export interface CashSummaryResult {
  readonly efectivoCobradoPen: bigint;
  readonly totalCajaEjemploPen: bigint;
  readonly cajaNetaPen: bigint;
  readonly disponibleCajaPen: bigint;
}

export interface CumulativeHandoffLimitsInput {
  readonly aperturasAcumuladasPen: bigint;
  readonly cobrosEfectivoAcumuladosPen: bigint;
  readonly gastosOperativosAcumuladosPen: bigint;
  readonly gastosFijosAcumuladosPen: bigint;
  readonly deudasManualesAcumuladasPen: bigint;
  readonly depositosAcumuladosPen: bigint;
  readonly entregasFisicasPreviasPen: bigint;
  readonly cobrosYapeHastaHoyPen: bigint;
  readonly yapeEntregadoPrevioPen: bigint;
}

export interface ProfitCalculationInput {
  readonly totalVentasPen: bigint;
  readonly costoHistoricoVendidoPen: bigint;
  readonly gastosOperativosPen: bigint;
  readonly gastosFijosPen: bigint;
  readonly costoHistoricoPerdidasPen: bigint;
  readonly valorVentaPerdidasPen: bigint;
  readonly missingHistoricalCostCount: number;
}

export interface ProfitCalculationResult {
  readonly totalVentasPen: bigint;
  readonly margenBrutoPen: bigint;
  readonly totalDescontadoPen: bigint;
  readonly gananciaNetaPen: bigint | null;
  readonly margenNetoPct: number | null;
  readonly valorVentaPerdidasInformativoPen: bigint;
  readonly pendienteVerificacionCostos: boolean;
}

export interface BankWeekSummary {
  readonly weekFrom: string;
  readonly weekTo: string;
  readonly subtotalIngresosPen: bigint;
  readonly subtotalRetirosPen: bigint;
  readonly totalSemanalPen: bigint;
  readonly totalAcumuladoPen: bigint;
}

/**
 * Servicio puro de dominio con todas las fórmulas contables del Negocio Común (RN-014 a RN-028).
 * Aritmética 100 % en enteros bigint (céntimos PEN).
 */
export class CommerceFormulaService {
  static validateSalePaymentBalance(input: {
    readonly totalPen: bigint;
    readonly efectivoPen: bigint;
    readonly digitalPen: bigint;
    readonly deudaPen: bigint;
  }): Result<void, ValidationError> {
    if (
      input.totalPen <= 0n ||
      input.efectivoPen < 0n ||
      input.digitalPen < 0n ||
      input.deudaPen < 0n
    ) {
      return err(new ValidationError("Los montos de venta y medios de pago deben ser válidos."));
    }
    if (input.efectivoPen + input.digitalPen + input.deudaPen !== input.totalPen) {
      return err(
        new ValidationError(
          "La suma de efectivo + pago digital + deuda debe coincidir exactamente con el subtotal de facturación.",
        ),
      );
    }
    return ok(undefined);
  }

  /**
   * RN-019 a RN-021: pedido al contado (saldo 0) o a crédito aplicando tasa del socio una sola vez.
   */
  static computeReceiptFinancing(input: {
    readonly costoPedidoPen: bigint;
    readonly modalidad: "CONTADO" | "CREDITO";
    readonly interesBps: InterestBps;
    readonly pagoInicialPen: bigint;
  }): Result<
    { readonly deudaInicialPen: bigint; readonly pagadoInicialPen: bigint; readonly saldoPen: bigint },
    ValidationError
  > {
    if (input.costoPedidoPen <= 0n) {
      return err(new ValidationError("El costo del pedido debe ser mayor a cero."));
    }
    if (input.modalidad === "CONTADO") {
      return ok({
        deudaInicialPen: input.costoPedidoPen,
        pagadoInicialPen: input.costoPedidoPen,
        saldoPen: 0n,
      });
    }
    const financed = MoneyCents.fromCents(input.costoPedidoPen, "PEN").applyInterestBps(
      input.interesBps,
    ).cents;
    if (input.pagoInicialPen < 0n || input.pagoInicialPen > financed) {
      return err(new ValidationError("El pago inicial no puede ser negativo ni superar la deuda total."));
    }
    return ok({
      deudaInicialPen: financed,
      pagadoInicialPen: input.pagoInicialPen,
      saldoPen: financed - input.pagoInicialPen,
    });
  }

  /**
   * RN-024 a RN-027: mantiene ambas métricas de caja (diaria vs semanal/mensual) + Caja neta + Disponible.
   */
  static computeCashSummary(input: CashSummaryInput): CashSummaryResult {
    const efectivoCobradoPen = input.subtotalFacturacionPen - input.pagosDigitalesPen - input.deudasPen;
    const totalCajaEjemploPen =
      input.period === "day"
        ? input.subtotalFacturacionPen -
          input.pagosDigitalesPen -
          input.gastosOperativosPen -
          input.deudasPen
        : input.subtotalFacturacionPen - input.pagosDigitalesPen - input.gastosOperativosPen;

    const cajaNetaPen =
      input.subtotalFacturacionPen -
      input.pagosDigitalesPen -
      input.gastosOperativosPen -
      input.deudasPen -
      input.gastosFijosPen;

    const disponibleCajaPen =
      input.aperturasPen + cajaNetaPen - input.depositosPen - input.entregasFisicasPen;

    return {
      efectivoCobradoPen,
      totalCajaEjemploPen,
      cajaNetaPen,
      disponibleCajaPen,
    };
  }

  static computeHandoffLimits(input: CumulativeHandoffLimitsInput): {
    readonly efectivoDisponiblePen: bigint;
    readonly yapeDisponiblePen: bigint;
  } {
    const rawCash =
      input.aperturasAcumuladasPen +
      input.cobrosEfectivoAcumuladosPen -
      input.gastosOperativosAcumuladosPen -
      input.gastosFijosAcumuladosPen -
      input.deudasManualesAcumuladasPen -
      input.depositosAcumuladosPen -
      input.entregasFisicasPreviasPen;

    const rawYape = input.cobrosYapeHastaHoyPen - input.yapeEntregadoPrevioPen;

    return {
      efectivoDisponiblePen: rawCash > 0n ? rawCash : 0n,
      yapeDisponiblePen: rawYape > 0n ? rawYape : 0n,
    };
  }

  /**
   * RN-028: Ganancia = ventas − costo vendido − operativos − fijos − costo pérdidas.
   * Si falta algún costo histórico, marca resultado pendiente para no engañar al socio.
   */
  static computeProfits(input: ProfitCalculationInput): ProfitCalculationResult {
    const margenBrutoPen = input.totalVentasPen - input.costoHistoricoVendidoPen;
    const totalDescontadoPen =
      input.costoHistoricoVendidoPen +
      input.gastosOperativosPen +
      input.gastosFijosPen +
      input.costoHistoricoPerdidasPen;

    if (input.missingHistoricalCostCount > 0) {
      return {
        totalVentasPen: input.totalVentasPen,
        margenBrutoPen,
        totalDescontadoPen,
        gananciaNetaPen: null,
        margenNetoPct: null,
        valorVentaPerdidasInformativoPen: input.valorVentaPerdidasPen,
        pendienteVerificacionCostos: true,
      };
    }

    const gananciaNetaPen = input.totalVentasPen - totalDescontadoPen;
    const margenNetoPct =
      input.totalVentasPen > 0n
        ? Number(((Number(gananciaNetaPen) / Number(input.totalVentasPen)) * 100).toFixed(2))
        : 0;

    return {
      totalVentasPen: input.totalVentasPen,
      margenBrutoPen,
      totalDescontadoPen,
      gananciaNetaPen,
      margenNetoPct,
      valorVentaPerdidasInformativoPen: input.valorVentaPerdidasPen,
      pendienteVerificacionCostos: false,
    };
  }

  /**
   * Cuenta corriente: TOTAL SEMANAL = ingresos − retiros; TOTAL ACUMULADO = suma progresiva.
   */
  static computeBankAccumulated(
    weeksAscending: readonly {
      readonly weekFrom: string;
      readonly weekTo: string;
      readonly subtotalIngresosPen: bigint;
      readonly subtotalRetirosPen: bigint;
    }[],
  ): readonly BankWeekSummary[] {
    let running = 0n;
    return weeksAscending.map((w) => {
      const totalSemanalPen = w.subtotalIngresosPen - w.subtotalRetirosPen;
      running += totalSemanalPen;
      return {
        ...w,
        totalSemanalPen,
        totalAcumuladoPen: running,
      };
    });
  }
}

export interface MultiCurrencyAuditFields {
  readonly monedaOriginal: CurrencyCode;
  readonly montoOriginalCents: bigint;
  readonly tipoCambio: number;
}
