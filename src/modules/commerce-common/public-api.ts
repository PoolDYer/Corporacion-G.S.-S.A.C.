/**
 * Frontera pública del módulo `commerce-common`.
 * Motor Negocio Común: ventas, pérdidas, entradas, financiamiento, caja, Yape, banco, ganancias.
 */
export const MODULE_NAME = "commerce-common" as const;

export { CommerceFormulaService } from "./domain/services/commerce-formulas.service";
export type {
  BankWeekSummary,
  CashSummaryResult,
  ProfitCalculationResult,
  SaleLineInput,
  SaleLossInput,
} from "./domain/services/commerce-formulas.service";
export type { CommercePeriodDashboard, FinancingBalanceItem } from "./domain/ports/commerce.ports";
