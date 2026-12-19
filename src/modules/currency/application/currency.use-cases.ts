import type { IClock, Result, ValidationError } from "../../../shared-kernel";
import {
  CurrencyConversionService,
  type ExchangeRateRecord,
  type FrozenMoneyInput,
  type FrozenMoneyRecord,
  type IExchangeRateRepository,
  type IExternalExchangeRateProvider,
} from "../domain/currency.domain";

export class SyncDailyExchangeRateUseCase {
  constructor(
    private readonly provider: IExternalExchangeRateProvider,
    private readonly repo: IExchangeRateRepository,
    private readonly clock: IClock,
  ) {}

  async execute(isoDate?: string): Promise<ExchangeRateRecord | null> {
    const date = isoDate ?? this.clock.todayLimaIso();
    const fetched = await this.provider.fetchDailyRate(date);
    if (fetched) {
      await this.repo.upsertRate(fetched);
      return fetched;
    }
    return this.repo.findLatestOnOrBefore(date);
  }
}

export class FreezeCurrencyAmountUseCase {
  constructor(
    private readonly repo: IExchangeRateRepository,
    private readonly clock: IClock,
  ) {}

  async execute(
    input: FrozenMoneyInput,
    isoDate?: string,
  ): Promise<Result<FrozenMoneyRecord, ValidationError>> {
    const ref =
      input.currency === "USD" && !input.manualExchangeRate
        ? await this.repo.findLatestOnOrBefore(isoDate ?? this.clock.todayLimaIso())
        : null;
    return CurrencyConversionService.freeze(input, ref);
  }
}
