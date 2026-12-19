import type { AreaId, TenantId, UserId } from "../../../../shared-kernel";

export interface AreaRecord {
  readonly id: AreaId;
  readonly socioId: TenantId;
  readonly tipo: "COMUN" | "PROPIO";
  readonly motor: "COMERCIALIZADORA" | "GENERICO";
  readonly nombreVisible: string;
  readonly rubro: string;
  readonly proveedorDefecto: string;
  readonly interesCreditoBps: number;
  readonly monedaBase: "PEN" | "USD";
}

export interface ProductRecord {
  readonly id: string;
  readonly socioId: TenantId;
  readonly areaId: AreaId;
  readonly codigo: string;
  readonly nombre: string;
  readonly unidadMedida: string;
  readonly stock: number;
  readonly precioVentaPen: bigint;
  readonly precioCompraPen: bigint | null;
  readonly costoPromedioPen: bigint;
  readonly stockMinimo: number;
  readonly activo: boolean;
}

export interface ProductMetrics {
  readonly productId: string;
  readonly codigo: string;
  readonly capitalPen: bigint;
  readonly inversionPen: bigint | null;
  readonly gananciaProyectadaPen: bigint | null;
}

export interface CatalogSummaryMetrics {
  readonly capitalTotalPen: bigint;
  readonly inversionTotalPen: bigint;
  readonly gananciaProyectadaTotalPen: bigint;
  readonly inversionParcial: boolean;
  readonly items: readonly ProductMetrics[];
}

export interface StockAdjustmentRecord {
  readonly id: string;
  readonly productoId: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly stockAnterior: number;
  readonly stockNuevo: number;
  readonly motivo: string;
  readonly usuarioId: UserId;
  readonly createdAt: string;
}

export interface StockAlertRecord {
  readonly id: string;
  readonly productoId: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly stock: number;
  readonly stockMinimo: number;
  readonly resolvedAt: string | null;
}

/**
 * Fórmulas de catálogo (RN-010 a RN-013):
 * CAPITAL = STOCK × PRECIO_VENTA
 * INVERSION = STOCK × PRECIO_COMPRA (si existe)
 * GANANCIA = CAPITAL − INVERSION
 */
export class CatalogMetricsService {
  static summarize(products: readonly ProductRecord[]): CatalogSummaryMetrics {
    let capitalTotalPen = 0n;
    let inversionTotalPen = 0n;
    let capitalConCosto = 0n;
    let inversionParcial = false;

    const items: ProductMetrics[] = products
      .filter((p) => p.activo)
      .map((p) => {
        const stockBig = BigInt(p.stock);
        const capitalPen = stockBig * p.precioVentaPen;
        capitalTotalPen += capitalPen;

        if (p.precioCompraPen === null) {
          if (p.stock > 0) inversionParcial = true;
          return {
            productId: p.id,
            codigo: p.codigo,
            capitalPen,
            inversionPen: null,
            gananciaProyectadaPen: null,
          };
        }

        const inversionPen = stockBig * p.precioCompraPen;
        capitalConCosto += capitalPen;
        inversionTotalPen += inversionPen;
        return {
          productId: p.id,
          codigo: p.codigo,
          capitalPen,
          inversionPen,
          gananciaProyectadaPen: capitalPen - inversionPen,
        };
      });

    return {
      capitalTotalPen,
      inversionTotalPen,
      gananciaProyectadaTotalPen: capitalConCosto - inversionTotalPen,
      inversionParcial,
      items,
    };
  }
}
