import {
  InterestBps,
  MoneyCents,
  StockQuantity,
  ValidationError,
  err,
  ok,
  type AreaId,
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import {
  CatalogMetricsService,
  type AreaRecord,
  type CatalogSummaryMetrics,
  type ProductRecord,
  type StockAdjustmentRecord,
  type StockAlertRecord,
} from "../../domain/entities/catalog";
import type { IAreasCatalogRepository } from "../../domain/ports/areas-catalog.ports";

export class AreasCatalogUseCases {
  constructor(
    private readonly repo: IAreasCatalogRepository,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly nextUuid: () => string,
  ) {}

  async listAreas(socioId: TenantId): Promise<readonly AreaRecord[]> {
    return this.repo.listAreas(socioId);
  }

  async updateAreaConfig(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly nombreVisible?: string;
    readonly rubro?: string;
    readonly proveedorDefecto?: string;
    readonly interesCreditoPercent?: number;
  }): Promise<Result<AreaRecord, DomainError>> {
    let bps: number | undefined;
    if (input.interesCreditoPercent !== undefined) {
      const bpsRes = InterestBps.fromPercent(input.interesCreditoPercent);
      if (!bpsRes.ok) return bpsRes;
      bps = bpsRes.value.value;
    }
    if (input.nombreVisible !== undefined && input.nombreVisible.trim().length < 2) {
      return err(new ValidationError("El nombre del área debe tener al menos 2 caracteres."));
    }
    return this.repo.updateAreaConfig({
      socioId: input.socioId,
      areaId: input.areaId,
      nombreVisible: input.nombreVisible?.trim(),
      rubro: input.rubro?.trim(),
      proveedorDefecto: input.proveedorDefecto?.trim(),
      interesCreditoBps: bps,
    });
  }

  async listProductsWithMetrics(
    socioId: TenantId,
    areaId: AreaId,
  ): Promise<{ readonly products: readonly ProductRecord[]; readonly metrics: CatalogSummaryMetrics }> {
    const products = await this.repo.listProducts(socioId, areaId);
    return { products, metrics: CatalogMetricsService.summarize(products) };
  }

  async createProduct(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly codigo: string;
    readonly nombre: string;
    readonly unidadMedida?: string;
    readonly stockInicial?: number;
    readonly precioVenta: number;
    readonly precioCompra?: number | null;
    readonly stockMinimo?: number;
  }): Promise<Result<ProductRecord, DomainError>> {
    const codigo = input.codigo.trim().toUpperCase();
    const nombre = input.nombre.trim();
    if (!codigo || nombre.length < 2) {
      return err(new ValidationError("Código y nombre de producto son obligatorios."));
    }
    const stockRes = StockQuantity.create(input.stockInicial ?? 0);
    if (!stockRes.ok) return stockRes;
    const minRes = StockQuantity.create(input.stockMinimo ?? 10);
    if (!minRes.ok) return minRes;
    const salePriceRes = MoneyCents.fromNonNegativeMajor(input.precioVenta, "PEN");
    if (!salePriceRes.ok) return salePriceRes;

    let purchaseCents: bigint | null = null;
    if (input.precioCompra !== undefined && input.precioCompra !== null) {
      const pRes = MoneyCents.fromNonNegativeMajor(input.precioCompra, "PEN");
      if (!pRes.ok) return pRes;
      purchaseCents = pRes.value.cents;
    }

    const created = await this.repo.createProduct({
      id: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      codigo,
      nombre,
      unidadMedida: (input.unidadMedida?.trim() || "UND").toUpperCase(),
      stockInicial: stockRes.value.value,
      precioVentaPen: salePriceRes.value.cents,
      precioCompraPen: purchaseCents,
      stockMinimo: minRes.value.value,
    });
    if (!created.ok) return created;

    await this.repo.syncStockAlert(input.socioId, input.areaId, created.value.id, this.nextUuid());
    return ok(created.value);
  }

  async updateProductPrices(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly nombre: string;
    readonly unidadMedida?: string;
    readonly precioVenta: number;
    readonly precioCompra?: number | null;
    readonly stockMinimo: number;
    readonly activo: boolean;
  }): Promise<Result<ProductRecord, DomainError>> {
    const saleRes = MoneyCents.fromNonNegativeMajor(input.precioVenta, "PEN");
    if (!saleRes.ok) return saleRes;
    const minRes = StockQuantity.create(input.stockMinimo);
    if (!minRes.ok) return minRes;

    let purchaseCents: bigint | null = null;
    if (input.precioCompra !== undefined && input.precioCompra !== null) {
      const pRes = MoneyCents.fromNonNegativeMajor(input.precioCompra, "PEN");
      if (!pRes.ok) return pRes;
      purchaseCents = pRes.value.cents;
    }

    const updated = await this.repo.updateProductPricesAndMeta({
      socioId: input.socioId,
      areaId: input.areaId,
      productId: input.productId,
      nombre: input.nombre.trim(),
      unidadMedida: (input.unidadMedida?.trim() || "UND").toUpperCase(),
      precioVentaPen: saleRes.value.cents,
      precioCompraPen: purchaseCents,
      stockMinimo: minRes.value.value,
      activo: input.activo,
    });
    if (!updated.ok) return updated;

    await this.repo.syncStockAlert(input.socioId, input.areaId, updated.value.id, this.nextUuid());
    return ok(updated.value);
  }

  async adjustStockOptimistic(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly expectedStock: number;
    readonly newStock: number;
    readonly motivo: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly product: ProductRecord; readonly adjustment: StockAdjustmentRecord }, DomainError>> {
    const motivo = input.motivo.trim();
    if (motivo.length < 3 || motivo.length > 300) {
      return err(new ValidationError("El motivo del ajuste manual es obligatorio (3 a 300 caracteres)."));
    }
    const newStockRes = StockQuantity.create(input.newStock);
    if (!newStockRes.ok) return newStockRes;

    const res = await this.repo.adjustStockOptimistic({
      adjustmentId: this.nextUuid(),
      socioId: input.socioId,
      areaId: input.areaId,
      productId: input.productId,
      expectedStock: input.expectedStock,
      newStock: newStockRes.value.value,
      motivo,
      usuarioId: input.usuarioId,
    });
    if (!res.ok) return res;

    await this.repo.syncStockAlert(input.socioId, input.areaId, input.productId, this.nextUuid());
    await this.eventBus.publish({
      eventName: "StockChanged",
      occurredAt: this.clock.nowIso(),
      socioId: input.socioId,
      payload: {
        areaId: input.areaId,
        productId: input.productId,
        previousStock: res.value.adjustment.stockAnterior,
        newStock: res.value.adjustment.stockNuevo,
      },
    });
    return res;
  }

  async listActiveAlerts(socioId: TenantId, areaId: AreaId): Promise<readonly StockAlertRecord[]> {
    return this.repo.listActiveAlerts(socioId, areaId);
  }

  async listAdjustments(socioId: TenantId, areaId: AreaId): Promise<readonly StockAdjustmentRecord[]> {
    return this.repo.listStockAdjustments(socioId, areaId);
  }
}
