import {
  ValidationError,
  err,
  ok,
  type AreaId,
  type CurrencyCode,
  type DomainError,
  type Result,
  type TenantId,
  type UserId,
} from "../../../shared-kernel";

export interface CategoryRecord {
  readonly id: string;
  readonly areaId: AreaId;
  readonly tipo: "INGRESO" | "GASTO";
  readonly nombre: string;
  readonly activa: boolean;
}

export interface GenericAreaSummary {
  readonly from: string;
  readonly to: string;
  readonly totalIngresosPen: bigint;
  readonly totalGastosPen: bigint;
  readonly gananciaNetaPen: bigint;
  readonly valorInventarioPen: bigint;
}

export const RUBRO_TEMPLATES: Record<
  string,
  { readonly ingresos: readonly string[]; readonly gastos: readonly string[] }
> = {
  comercio: {
    ingresos: ["Ventas mostrador", "Ventas delivery", "Otros ingresos"],
    gastos: ["Compra de mercadería", "Alquiler", "Servicios básicos", "Personal", "Movilidad"],
  },
  servicios: {
    ingresos: ["Honorarios / Servicios", "Mantenimiento", "Consultoría"],
    gastos: ["Insumos operativos", "Software y herramientas", "Alquiler", "Marketing", "Movilidad"],
  },
  restaurante: {
    ingresos: ["Consumo salón", "Delivery", "Eventos"],
    gastos: ["Insumos de cocina", "Gas y servicios", "Personal", "Alquiler", "Empaques"],
  },
  transporte: {
    ingresos: ["Fletes y envíos", "Servicio de carga"],
    gastos: ["Combustible", "Mantenimiento vehicular", "Peajes", "Seguros", "Personal"],
  },
};

/**
 * Servicio puro de dominio para valoración Kárdex por Costo Promedio Ponderado (RN-029).
 * Aritmética 100 % en enteros bigint (céntimos PEN).
 */
export class KardexCostService {
  static computeWeightedAverageCost(input: {
    readonly currentStock: number;
    readonly currentAvgCostPen: bigint;
    readonly incomingQty: number;
    readonly incomingUnitCostPen: bigint;
  }): Result<{ readonly newStock: number; readonly newAvgCostPen: bigint }, ValidationError> {
    if (
      !Number.isInteger(input.currentStock) ||
      input.currentStock < 0 ||
      !Number.isInteger(input.incomingQty) ||
      input.incomingQty <= 0 ||
      input.currentAvgCostPen < 0n ||
      input.incomingUnitCostPen < 0n
    ) {
      return err(new ValidationError("Parámetros de costo promedio ponderado inválidos."));
    }
    const newStock = input.currentStock + input.incomingQty;
    const totalValue =
      BigInt(input.currentStock) * input.currentAvgCostPen +
      BigInt(input.incomingQty) * input.incomingUnitCostPen;
    const denom = BigInt(newStock);
    const newAvgCostPen = (totalValue + denom / 2n) / denom;
    return ok({ newStock, newAvgCostPen });
  }
}

export interface IGenericBusinessRepository {
  createCategory(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly tipo: "INGRESO" | "GASTO";
    readonly nombre: string;
  }): Promise<Result<CategoryRecord, DomainError>>;
  listCategories(socioId: TenantId, areaId: AreaId): Promise<readonly CategoryRecord[]>;
  recordMovement(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INGRESO" | "GASTO";
    readonly categoriaId: string;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal: CurrencyCode;
    readonly montoOriginalCents: bigint;
    readonly tipoCambio: number;
    readonly comprobanteUrl?: string | null;
    readonly usuarioId: UserId;
  }): Promise<{ readonly movementId: string }>;
  recordKardexAtomically(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productoId: string;
    readonly fecha: string;
    readonly tipo: "ENTRADA" | "SALIDA";
    readonly cantidad: number;
    readonly costoUnitarioPen: bigint;
    readonly detalle: string;
    readonly linkedCategoryId?: string;
    readonly linkedMovementId?: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly newStock: number; readonly newAvgCostPen: bigint; readonly kardexId: string }, DomainError>>;
  getAreaSummary(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly from: string;
    readonly to: string;
  }): Promise<GenericAreaSummary>;
}
