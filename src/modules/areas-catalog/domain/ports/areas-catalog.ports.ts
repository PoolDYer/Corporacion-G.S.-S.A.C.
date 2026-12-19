import type {
  AreaId,
  ConflictError,
  NotFoundError,
  Result,
  TenantId,
  UserId,
} from "../../../../shared-kernel";
import type {
  AreaRecord,
  ProductRecord,
  StockAdjustmentRecord,
  StockAlertRecord,
} from "../entities/catalog";

export interface IAreasCatalogRepository {
  listAreas(socioId: TenantId): Promise<readonly AreaRecord[]>;
  updateAreaConfig(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly nombreVisible?: string;
    readonly rubro?: string;
    readonly proveedorDefecto?: string;
    readonly interesCreditoBps?: number;
  }): Promise<Result<AreaRecord, NotFoundError>>;

  listProducts(socioId: TenantId, areaId: AreaId): Promise<readonly ProductRecord[]>;
  createProduct(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly codigo: string;
    readonly nombre: string;
    readonly unidadMedida: string;
    readonly stockInicial: number;
    readonly precioVentaPen: bigint;
    readonly precioCompraPen: bigint | null;
    readonly stockMinimo: number;
  }): Promise<Result<ProductRecord, ConflictError>>;
  updateProductPricesAndMeta(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly nombre: string;
    readonly unidadMedida: string;
    readonly precioVentaPen: bigint;
    readonly precioCompraPen: bigint | null;
    readonly stockMinimo: number;
    readonly activo: boolean;
  }): Promise<Result<ProductRecord, NotFoundError>>;

  adjustStockOptimistic(input: {
    readonly adjustmentId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly expectedStock: number;
    readonly newStock: number;
    readonly motivo: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly product: ProductRecord; readonly adjustment: StockAdjustmentRecord }, ConflictError | NotFoundError>>;

  syncStockAlert(socioId: TenantId, areaId: AreaId, productId: string, alertId: string): Promise<void>;
  listActiveAlerts(socioId: TenantId, areaId: AreaId): Promise<readonly StockAlertRecord[]>;
  listStockAdjustments(socioId: TenantId, areaId: AreaId): Promise<readonly StockAdjustmentRecord[]>;
}
