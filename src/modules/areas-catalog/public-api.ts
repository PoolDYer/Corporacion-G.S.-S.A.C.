/**
 * Frontera pública del módulo `areas-catalog`.
 * 2 áreas por socio, parámetros independientes, catálogo vacío inicial, stock y alertas.
 */
export const MODULE_NAME = "areas-catalog" as const;

export { CatalogMetricsService } from "./domain/entities/catalog";
export type {
  AreaRecord,
  CatalogSummaryMetrics,
  ProductMetrics,
  ProductRecord,
  StockAdjustmentRecord,
  StockAlertRecord,
} from "./domain/entities/catalog";
