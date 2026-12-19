/**
 * Frontera pública del módulo `budgets-analytics`.
 * Presupuestos 80/100 %, consolidado individual del socio y exportadores con marca.
 */
export const MODULE_NAME = "budgets-analytics" as const;

export {
  BrandedPdfHtmlExporter,
  BudgetThresholdService,
  SpreadsheetReportExporter,
  escapeSpreadsheetFormula,
} from "./domain/budgets-analytics.domain";
export type {
  BudgetAlertLevel,
  BudgetStatusItem,
  ConsolidatedSocioReport,
  ExportedArtifact,
  IReportExporter,
} from "./domain/budgets-analytics.domain";
