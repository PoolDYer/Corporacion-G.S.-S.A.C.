import {
  LimaClock,
  ValidationError,
  err,
  ok,
  type AreaId,
  type CurrencyCode,
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type {
  CommercePeriodDashboard,
  FinancingBalanceItem,
  ICommerceRepository,
} from "../../domain/ports/commerce.ports";
import {
  CommerceFormulaService,
  type SaleLineInput,
  type SaleLossInput,
} from "../../domain/services/commerce-formulas.service";

export class CommerceCommonUseCases {
  constructor(
    private readonly repo: ICommerceRepository,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly nextUuid: () => string,
  ) {}

  async registerSale(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly idempotencyKey?: string;
    readonly fecha: string;
    readonly detalle?: string;
    readonly items: readonly SaleLineInput[];
    readonly losses?: readonly SaleLossInput[];
    readonly efectivoPen: bigint;
    readonly digitalPen: bigint;
    readonly deudaPen: bigint;
    readonly metodo: "EFECTIVO" | "YAPE" | "TRANSFERENCIA" | "MIXTO" | "CREDITO";
    readonly referencia?: string;
    readonly monedaOriginal?: CurrencyCode;
    readonly montoOriginalCents?: bigint;
    readonly tipoCambio?: number;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly saleId: string; readonly totalPen: bigint; readonly deduplicated: boolean }, DomainError>> {
    if (input.items.length === 0) {
      return err(new ValidationError("La venta debe incluir al menos un producto."));
    }
    let totalPen = 0n;
    for (const item of input.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.unitPricePen < 0n) {
        return err(new ValidationError("Cantidad y precio unitario deben ser válidos."));
      }
      totalPen += BigInt(item.quantity) * item.unitPricePen;
    }

    const losses = input.losses ?? [];
    for (const loss of losses) {
      if (!Number.isInteger(loss.quantity) || loss.quantity <= 0 || !loss.motivo.trim()) {
        return err(new ValidationError("Cada pérdida requiere cantidad positiva y motivo obligatorio."));
      }
    }

    const balanceCheck = CommerceFormulaService.validateSalePaymentBalance({
      totalPen,
      efectivoPen: input.efectivoPen,
      digitalPen: input.digitalPen,
      deudaPen: input.deudaPen,
    });
    if (!balanceCheck.ok) return balanceCheck;

    const res = await this.repo.registerSaleAtomically({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      idempotencyKey: input.idempotencyKey,
      fecha: input.fecha,
      detalle: input.detalle?.trim() ?? "",
      items: input.items,
      losses,
      efectivoPen: input.efectivoPen,
      digitalPen: input.digitalPen,
      deudaPen: input.deudaPen,
      metodo: input.metodo,
      referencia: input.referencia?.trim() ?? "",
      monedaOriginal: input.monedaOriginal ?? "PEN",
      montoOriginalCents: input.montoOriginalCents ?? totalPen,
      tipoCambio: input.tipoCambio ?? 1,
      usuarioId: input.usuarioId,
    });
    if (!res.ok) return res;

    if (!res.value.deduplicated) {
      await this.eventBus.publish({
        eventName: "SaleRegistered",
        occurredAt: this.clock.nowIso(),
        socioId: input.socioId,
        payload: { areaId: input.areaId, saleId: res.value.saleId, totalPen: res.value.totalPen.toString() },
      });
    }
    return ok(res.value);
  }

  async registerReceipt(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly proveedor?: string;
    readonly modalidad: "CONTADO" | "CREDITO";
    readonly pagoInicialPen?: bigint;
    readonly items: readonly { readonly productId: string; readonly quantity: number }[];
    readonly usuarioId: UserId;
  }) {
    if (input.items.length === 0) {
      return err(new ValidationError("La entrada debe incluir al menos un producto."));
    }
    return this.repo.registerReceiptAtomically({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      fecha: input.fecha,
      proveedor: input.proveedor?.trim(),
      modalidad: input.modalidad,
      pagoInicialPen: input.pagoInicialPen ?? 0n,
      items: input.items,
      usuarioId: input.usuarioId,
    });
  }

  async recordFinancingPayment(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly entradaId: string;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly detalle?: string;
    readonly usuarioId: UserId;
  }) {
    if (input.montoPen <= 0n) {
      return err(new ValidationError("El monto del abono debe ser mayor a cero."));
    }
    return this.repo.recordFinancingPaymentAtomically({
      paymentId: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      entradaId: input.entradaId,
      fecha: input.fecha,
      montoPen: input.montoPen,
      detalle: input.detalle?.trim() ?? "",
      usuarioId: input.usuarioId,
    });
  }

  async listFinancing(socioId: TenantId, areaId: AreaId): Promise<readonly FinancingBalanceItem[]> {
    return this.repo.listFinancingBalances(socioId, areaId);
  }

  async recordExpense(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "OPERATING" | "FIXED";
    readonly categoriaId?: string | null;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal?: CurrencyCode;
    readonly montoOriginalCents?: bigint;
    readonly tipoCambio?: number;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly expenseId: string }, DomainError>> {
    if (input.montoPen <= 0n || !input.detalle.trim()) {
      return err(new ValidationError("Detalle y monto mayor a cero son obligatorios."));
    }
    const created = await this.repo.recordExpense({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      fecha: input.fecha,
      tipo: input.tipo,
      categoriaId: input.categoriaId ?? null,
      detalle: input.detalle.trim(),
      montoPen: input.montoPen,
      monedaOriginal: input.monedaOriginal ?? "PEN",
      montoOriginalCents: input.montoOriginalCents ?? input.montoPen,
      tipoCambio: input.tipoCambio ?? 1,
      usuarioId: input.usuarioId,
    });

    await this.eventBus.publish({
      eventName: "ExpenseRecorded",
      occurredAt: this.clock.nowIso(),
      socioId: input.socioId,
      payload: {
        areaId: input.areaId,
        categoriaId: input.categoriaId ?? null,
        periodo: LimaClock.yearMonth(input.fecha),
        montoPen: input.montoPen.toString(),
      },
    });
    return ok(created);
  }

  async recordCashOpening(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }) {
    if (input.montoPen < 0n) {
      return err(new ValidationError("La apertura de caja no puede ser negativa."));
    }
    return this.repo.recordCashOpening(input);
  }

  async recordCashHandoff(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly idempotencyKey?: string;
    readonly fecha: string;
    readonly efectivoPen: bigint;
    readonly yapePen: bigint;
    readonly detalle?: string;
    readonly usuarioId: UserId;
  }) {
    if (input.efectivoPen < 0n || input.yapePen < 0n || (input.efectivoPen === 0n && input.yapePen === 0n)) {
      return err(new ValidationError("Ingrese un monto válido de efectivo y/o Yape a entregar."));
    }
    return this.repo.recordCashHandoffAtomically({
      id: this.nextUuid(),
      treasuryId: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      idempotencyKey: input.idempotencyKey,
      fecha: input.fecha,
      todayLimaIso: this.clock.todayLimaIso(),
      efectivoPen: input.efectivoPen,
      yapePen: input.yapePen,
      detalle: input.detalle?.trim() ?? "Entrega acumulada al dueño",
      usuarioId: input.usuarioId,
    });
  }

  async recordBankMovement(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INCOME" | "WITHDRAWAL";
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly movementId: string }, DomainError>> {
    if (input.montoPen <= 0n || !input.detalle.trim()) {
      return err(new ValidationError("Motivo/detalle y monto positivo son obligatorios."));
    }
    const created = await this.repo.recordBankMovement({
      id: this.nextUuid(),
      ...input,
      detalle: input.detalle.trim(),
    });
    return ok(created);
  }

  async getDashboard(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly period: "day" | "week" | "month";
    readonly isoDate: string;
  }): Promise<CommercePeriodDashboard> {
    const range =
      input.period === "day"
        ? { from: input.isoDate, to: input.isoDate }
        : input.period === "week"
          ? LimaClock.weekRangeMonToSun(input.isoDate)
          : LimaClock.monthRange(input.isoDate);

    return this.repo.getPeriodDashboard({
      socioId: input.socioId,
      areaId: input.areaId,
      period: input.period,
      from: range.from,
      to: range.to,
    });
  }
}
