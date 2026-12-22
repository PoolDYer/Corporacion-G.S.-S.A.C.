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
} from "../../../shared-kernel";
import {
  RUBRO_TEMPLATES,
  type CategoryRecord,
  type GenericAreaSummary,
  type IGenericBusinessRepository,
} from "../domain/generic-business.domain";

export class GenericBusinessUseCases {
  constructor(
    private readonly repo: IGenericBusinessRepository,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly nextUuid: () => string,
  ) {}

  async applyRubroTemplate(
    socioId: TenantId,
    areaId: AreaId,
    rubroKey: string,
  ): Promise<Result<readonly CategoryRecord[], DomainError>> {
    const tpl = RUBRO_TEMPLATES[rubroKey.trim().toLowerCase()];
    if (!tpl) {
      return err(new ValidationError(`Plantilla de rubro desconocida: "${rubroKey}".`));
    }
    const created: CategoryRecord[] = [];
    for (const nombre of tpl.ingresos) {
      const r = await this.repo.createCategory({
        id: this.nextUuid(),
        socioId,
        areaId,
        tipo: "INGRESO",
        nombre,
      });
      if (r.ok) created.push(r.value);
    }
    for (const nombre of tpl.gastos) {
      const r = await this.repo.createCategory({
        id: this.nextUuid(),
        socioId,
        areaId,
        tipo: "GASTO",
        nombre,
      });
      if (r.ok) created.push(r.value);
    }
    return ok(created);
  }

  async createCategory(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly tipo: "INGRESO" | "GASTO";
    readonly nombre: string;
  }) {
    if (input.nombre.trim().length < 2) {
      return err(new ValidationError("El nombre de categoría debe tener al menos 2 caracteres."));
    }
    return this.repo.createCategory({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      tipo: input.tipo,
      nombre: input.nombre.trim(),
    });
  }

  async recordMovement(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INGRESO" | "GASTO";
    readonly categoriaId: string;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal?: CurrencyCode;
    readonly montoOriginalCents?: bigint;
    readonly tipoCambio?: number;
    readonly comprobanteUrl?: string | null;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly movementId: string }, DomainError>> {
    if (input.montoPen <= 0n || !input.detalle.trim()) {
      return err(new ValidationError("Detalle y monto positivo son obligatorios."));
    }
    const created = await this.repo.recordMovement({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      fecha: input.fecha,
      tipo: input.tipo,
      categoriaId: input.categoriaId,
      detalle: input.detalle.trim(),
      montoPen: input.montoPen,
      monedaOriginal: input.monedaOriginal ?? "PEN",
      montoOriginalCents: input.montoOriginalCents ?? input.montoPen,
      tipoCambio: input.tipoCambio ?? 1,
      comprobanteUrl: input.comprobanteUrl ?? null,
      usuarioId: input.usuarioId,
    });

    if (input.tipo === "GASTO") {
      await this.eventBus.publish({
        eventName: "ExpenseRecorded",
        occurredAt: this.clock.nowIso(),
        socioId: input.socioId,
        payload: {
          areaId: input.areaId,
          categoriaId: input.categoriaId,
          periodo: LimaClock.yearMonth(input.fecha),
          montoPen: input.montoPen.toString(),
        },
      });
    }
    return ok(created);
  }

  async recordKardex(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productoId: string;
    readonly fecha: string;
    readonly tipo: "ENTRADA" | "SALIDA";
    readonly cantidad: number;
    readonly costoUnitarioPen: bigint;
    readonly detalle?: string;
    readonly linkedCategoryId?: string;
    readonly usuarioId: UserId;
  }) {
    return this.repo.recordKardexAtomically({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      productoId: input.productoId,
      fecha: input.fecha,
      tipo: input.tipo,
      cantidad: input.cantidad,
      costoUnitarioPen: input.costoUnitarioPen,
      detalle: input.detalle?.trim() ?? "",
      linkedCategoryId: input.linkedCategoryId,
      linkedMovementId: input.linkedCategoryId ? this.nextUuid() : undefined,
      usuarioId: input.usuarioId,
    });
  }

  async listCategories(socioId: TenantId, areaId: AreaId): Promise<readonly CategoryRecord[]> {
    return this.repo.listCategories(socioId, areaId);
  }

  async getSummary(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly from: string;
    readonly to: string;
  }): Promise<GenericAreaSummary> {
    return this.repo.getAreaSummary(input);
  }
}
