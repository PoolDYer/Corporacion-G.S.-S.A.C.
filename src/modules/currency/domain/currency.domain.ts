import {
  MoneyCents,
  ValidationError,
  err,
  ok,
  type CurrencyCode,
  type Result,
} from "../../../shared-kernel";

export interface ExchangeRateRecord {
  readonly fecha: string; // YYYY-MM-DD
  readonly compra: number;
  readonly venta: number;
  readonly fuente: string;
}

export interface FrozenMoneyInput {
  readonly amountMajor: number;
  readonly currency: CurrencyCode;
  readonly manualExchangeRate?: number;
}

export interface FrozenMoneyRecord {
  readonly monedaOriginal: CurrencyCode;
  readonly montoOriginalCents: bigint;
  readonly tipoCambio: number;
  readonly montoPenCents: bigint;
}

export interface IExchangeRateRepository {
  upsertRate(rate: ExchangeRateRecord): Promise<void>;
  findLatestOnOrBefore(isoDate: string): Promise<ExchangeRateRecord | null>;
}

export interface IExternalExchangeRateProvider {
  fetchDailyRate(isoDate: string): Promise<ExchangeRateRecord | null>;
}

/**
 * Servicio puro de dominio para congelar operaciones en PEN o USD (RN-001, RN-030).
 */
export class CurrencyConversionService {
  static freeze(
    input: FrozenMoneyInput,
    referenceRate: ExchangeRateRecord | null,
  ): Result<FrozenMoneyRecord, ValidationError> {
    const moneyRes = MoneyCents.fromNonNegativeMajor(input.amountMajor, input.currency);
    if (!moneyRes.ok) return moneyRes;

    if (input.currency === "PEN") {
      return ok({
        monedaOriginal: "PEN",
        montoOriginalCents: moneyRes.value.cents,
        tipoCambio: 1,
        montoPenCents: moneyRes.value.cents,
      });
    }

    const rate = input.manualExchangeRate ?? referenceRate?.venta;
    if (!rate || !Number.isFinite(rate) || rate <= 0) {
      return err(
        new ValidationError(
          "No existe tipo de cambio BCRP vigente para la fecha; ingrese un tipo de cambio manual mayor a cero.",
        ),
      );
    }

    const converted = moneyRes.value.convertToPen(rate);
    if (!converted.ok) return converted;

    return ok({
      monedaOriginal: "USD",
      montoOriginalCents: moneyRes.value.cents,
      tipoCambio: Number(rate.toFixed(4)),
      montoPenCents: converted.value.cents,
    });
  }
}
