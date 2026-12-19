/**
 * Frontera pública del módulo `generic-business`.
 * Motor Negocio Propio: rubro libre, categorías, ingresos/gastos y kárdex costo promedio.
 */
export const MODULE_NAME = "generic-business" as const;

export { KardexCostService, RUBRO_TEMPLATES } from "./domain/generic-business.domain";
export type {
  CategoryRecord,
  GenericAreaSummary,
  IGenericBusinessRepository,
} from "./domain/generic-business.domain";
