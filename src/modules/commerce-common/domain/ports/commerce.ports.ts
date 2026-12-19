import type {
  AreaId,
  CurrencyCode,
  DomainError,
  Result,
  TenantId,
  UserId,
} from "../../../../shared-kernel";
import type {
  BankWeekSummary,
  CashSummaryResult,
  ProfitCalculationResult,
  SaleLineInput,
  SaleLossInput,
} from "../services/commerce-formulas.service";

export interface RegisterSaleInput {
  readonly id: string;
  readonly socioId: TenantId;
  readonly areaId: AreaId;
  readonly idempotencyKey?: string;
  readonly fecha: string;
  readonly detalle: string;
  readonly items: readonly SaleLineInput[];
  readonly losses: readonly SaleLossInput[];
  readonly efectivoPen: bigint;
  readonly digitalPen: bigint;
  readonly deudaPen: bigint;
  readonly metodo: "EFECTIVO" | "YAPE" | "TRANSFERENCIA" | "MIXTO" | "CREDITO";
  readonly referencia: string;
  readonly monedaOriginal: CurrencyCode;
  readonly montoOriginalCents: bigint;
  readonly tipoCambio: number;
  readonly usuarioId: UserId;
}

export interface RegisterReceiptInput {
  readonly id: string;
  readonly socioId: TenantId;
  readonly areaId: AreaId;
  readonly fecha: string;
  readonly proveedor?: string;
  readonly modalidad: "CONTADO" | "CREDITO";
  readonly pagoInicialPen: bigint;
  readonly items: readonly { readonly productId: string; readonly quantity: number }[];
  readonly usuarioId: UserId;
}

export interface FinancingBalanceItem {
  readonly entradaId: string;
  readonly fecha: string;
  readonly proveedor: string;
  readonly deudaInicialPen: bigint;
  readonly pagadoTotalPen: bigint;
  readonly saldoPen: bigint;
}

export interface CommercePeriodDashboard {
  readonly period: "day" | "week" | "month";
  readonly from: string;
  readonly to: string;
  readonly cash: CashSummaryResult;
  readonly profits: ProfitCalculationResult;
  readonly bankWeeks: readonly BankWeekSummary[];
}

export interface ICommerceRepository {
  registerSaleAtomically(
    input: RegisterSaleInput,
  ): Promise<Result<{ readonly saleId: string; readonly totalPen: bigint; readonly deduplicated: boolean }, DomainError>>;

  registerReceiptAtomically(
    input: RegisterReceiptInput,
  ): Promise<Result<{ readonly entradaId: string; readonly deudaInicialPen: bigint; readonly saldoPen: bigint; readonly interesBpsAplicado: number }, DomainError>>;

  recordFinancingPaymentAtomically(input: {
    readonly paymentId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly entradaId: string;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly detalle: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly saldoRestantePen: bigint }, DomainError>>;

  listFinancingBalances(socioId: TenantId, areaId: AreaId): Promise<readonly FinancingBalanceItem[]>;

  recordExpense(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "OPERATING" | "FIXED";
    readonly categoriaId?: string | null;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal: CurrencyCode;
    readonly montoOriginalCents: bigint;
    readonly tipoCambio: number;
    readonly usuarioId: UserId;
  }): Promise<{ readonly expenseId: string }>;

  recordCashOpening(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }): Promise<Result<void, DomainError>>;

  recordCashHandoffAtomically(input: {
    readonly id: string;
    readonly treasuryId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly idempotencyKey?: string;
    readonly fecha: string;
    readonly todayLimaIso: string;
    readonly efectivoPen: bigint;
    readonly yapePen: bigint;
    readonly detalle: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly handoffId: string; readonly efectivoDisponibleDespues: bigint; readonly yapeDisponibleDespues: bigint }, DomainError>>;

  recordBankMovement(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INCOME" | "WITHDRAWAL";
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }): Promise<{ readonly movementId: string }>;

  getPeriodDashboard(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly period: "day" | "week" | "month";
    readonly from: string;
    readonly to: string;
  }): Promise<CommercePeriodDashboard>;
}
