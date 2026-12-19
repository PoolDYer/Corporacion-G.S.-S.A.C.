export type DomainErrorCode =
  | "VALIDATION_ERROR"
  | "CONFLICT_ERROR"
  | "FORBIDDEN_ERROR"
  | "NOT_FOUND_ERROR"
  | "CURRENCY_MISMATCH"
  | "INSUFFICIENT_STOCK"
  | "SOCIO_SUSPENDED"
  | "CASH_LIMIT_EXCEEDED";

export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string,
    public readonly httpStatus: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super("VALIDATION_ERROR", message, 400, details);
  }
}

export class ConflictError extends DomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super("CONFLICT_ERROR", message, 409, details);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super("FORBIDDEN_ERROR", message, 403, details);
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super("NOT_FOUND_ERROR", message, 404, details);
  }
}

export class CurrencyMismatchError extends DomainError {
  constructor(expected: string, actual: string) {
    super(
      "CURRENCY_MISMATCH",
      `No se pueden operar montos en monedas distintas (${expected} vs ${actual}).`,
      422,
      { expected, actual },
    );
  }
}

export class InsufficientStockError extends DomainError {
  constructor(productCode: string, available: number, requested: number) {
    super(
      "INSUFFICIENT_STOCK",
      `Stock insuficiente para ${productCode}: disponible ${available}, solicitado ${requested}.`,
      409,
      { productCode, available, requested },
    );
  }
}

export class SocioSuspendedError extends DomainError {
  constructor(socioSlug?: string) {
    super(
      "SOCIO_SUSPENDED",
      "Esta cuenta está suspendida. Contacte al administrador de la plataforma.",
      403,
      socioSlug ? { socioSlug } : undefined,
    );
  }
}

export class CashLimitExceededError extends DomainError {
  constructor(channel: "EFECTIVO" | "YAPE", availableCents: bigint, requestedCents: bigint) {
    super(
      "CASH_LIMIT_EXCEEDED",
      `El monto solicitado en ${channel} excede el saldo disponible acumulado.`,
      422,
      {
        channel,
        availableCents: availableCents.toString(),
        requestedCents: requestedCents.toString(),
      },
    );
  }
}
