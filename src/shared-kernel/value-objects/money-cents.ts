import { CurrencyMismatchError, ValidationError } from "../errors";
import { err, ok, type Result } from "../result";
import type { InterestBps } from "./interest-bps";

export type CurrencyCode = "PEN" | "USD";

const EXCHANGE_RATE_SCALE = 10_000n;

export class MoneyCents {
  private constructor(
    public readonly cents: bigint,
    public readonly currency: CurrencyCode,
  ) {}

  static zero(currency: CurrencyCode = "PEN"): MoneyCents {
    return new MoneyCents(0n, currency);
  }

  static fromCents(cents: bigint, currency: CurrencyCode = "PEN"): MoneyCents {
    return new MoneyCents(cents, currency);
  }

  static fromMajor(amount: number, currency: CurrencyCode = "PEN"): Result<MoneyCents, ValidationError> {
    if (!Number.isFinite(amount)) {
      return err(new ValidationError("El monto debe ser un número finito."));
    }
    return ok(new MoneyCents(BigInt(Math.round(amount * 100)), currency));
  }

  static fromNonNegativeMajor(
    amount: number,
    currency: CurrencyCode = "PEN",
  ): Result<MoneyCents, ValidationError> {
    if (!Number.isFinite(amount) || amount < 0) {
      return err(new ValidationError("El monto debe ser mayor o igual a cero."));
    }
    return ok(new MoneyCents(BigInt(Math.round(amount * 100)), currency));
  }

  add(other: MoneyCents): Result<MoneyCents, CurrencyMismatchError> {
    if (this.currency !== other.currency) {
      return err(new CurrencyMismatchError(this.currency, other.currency));
    }
    return ok(new MoneyCents(this.cents + other.cents, this.currency));
  }

  subtract(other: MoneyCents): Result<MoneyCents, CurrencyMismatchError> {
    if (this.currency !== other.currency) {
      return err(new CurrencyMismatchError(this.currency, other.currency));
    }
    return ok(new MoneyCents(this.cents - other.cents, this.currency));
  }

  multiplyByInt(quantity: number): Result<MoneyCents, ValidationError> {
    if (!Number.isInteger(quantity)) {
      return err(new ValidationError("La cantidad debe ser un número entero."));
    }
    return ok(new MoneyCents(this.cents * BigInt(quantity), this.currency));
  }

  /**
   * Aplica una tasa de interés en basis points una sola vez (ej. 200 bps = 2 %)
   * con redondeo half-up en aritmética entera (sin coma flotante).
   */
  applyInterestBps(bps: InterestBps): MoneyCents {
    const numerator = this.cents * BigInt(bps.value);
    const roundedInterest = (numerator + 5_000n) / 10_000n;
    return new MoneyCents(this.cents + roundedInterest, this.currency);
  }

  /**
   * Convierte USD a PEN congelando el tipo de cambio (hasta 4 decimales)
   * usando aritmética entera escalada por 10,000.
   */
  convertToPen(exchangeRate: number): Result<MoneyCents, ValidationError> {
    if (this.currency === "PEN") {
      return ok(this);
    }
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      return err(new ValidationError("El tipo de cambio debe ser mayor a cero."));
    }
    const scaledRate = BigInt(Math.round(exchangeRate * Number(EXCHANGE_RATE_SCALE)));
    const numerator = this.cents * scaledRate;
    const half = EXCHANGE_RATE_SCALE / 2n;
    const penCents =
      numerator >= 0n
        ? (numerator + half) / EXCHANGE_RATE_SCALE
        : (numerator - half) / EXCHANGE_RATE_SCALE;
    return ok(new MoneyCents(penCents, "PEN"));
  }

  toMajorNumber(): number {
    return Number(this.cents) / 100;
  }

  format(): string {
    const prefix = this.currency === "PEN" ? "S/" : "US$";
    const negative = this.cents < 0n;
    const abs = negative ? -this.cents : this.cents;
    const whole = abs / 100n;
    const fraction = (abs % 100n).toString().padStart(2, "0");
    const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return `${negative ? "-" : ""}${prefix} ${wholeFormatted}.${fraction}`;
  }
}
