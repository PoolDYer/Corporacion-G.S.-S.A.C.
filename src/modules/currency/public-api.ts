/**
 * Frontera pública del módulo `currency`.
 * Ingesta BCRP y tipo de cambio PEN/USD congelado por operación.
 */
export const MODULE_NAME = "currency" as const;

export { CurrencyConversionService } from "./domain/currency.domain";
export type {
  ExchangeRateRecord,
  FrozenMoneyInput,
  FrozenMoneyRecord,
  IExchangeRateRepository,
  IExternalExchangeRateProvider,
} from "./domain/currency.domain";
