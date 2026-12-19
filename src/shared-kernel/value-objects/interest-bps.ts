import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

export class InterestBps {
  public static readonly DEFAULT_COMMON_BUSINESS_BPS = 200; // 2.00 %

  private constructor(public readonly value: number) {}

  static create(bps: number): Result<InterestBps, ValidationError> {
    if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
      return err(
        new ValidationError("La tasa de interés en basis points debe estar entre 0 y 10000."),
      );
    }
    return ok(new InterestBps(bps));
  }

  static fromPercent(percent: number): Result<InterestBps, ValidationError> {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      return err(new ValidationError("El porcentaje de interés debe estar entre 0 % y 100 %."));
    }
    return InterestBps.create(Math.round(percent * 100));
  }

  static defaultCommonBusiness(): InterestBps {
    return new InterestBps(InterestBps.DEFAULT_COMMON_BUSINESS_BPS);
  }

  toPercent(): number {
    return this.value / 100;
  }
}
