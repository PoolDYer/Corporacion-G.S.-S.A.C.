# Plan Técnico — Spec 006 & Spec 007 (Sprint 6)

- Migración `db/migrations/004_generic_and_budgets.sql`: `categoria`, `mov_financiero`, `mov_recurrente`, `kardex`, `presupuesto`, `presupuesto_alerta`, `google_conexion` — todas con `FORCE ROW LEVEL SECURITY` y 0 grants a `platform_admin_db`.
- `generic-business`: `KardexCostService` (CPP exacto en `bigint`), `RUBRO_TEMPLATES`, `GenericBusinessUseCases`, `PgGenericBusinessRepository`.
- `budgets-analytics`: `BudgetThresholdService` (80 % / 100 %), `ConsolidatedDashboardUseCase` (suma Común + Propio solo de 1 socio), Strategy Exporters (`ExcelCsvExporter` con `escapeSpreadsheetFormula` contra Formula Injection `RNF-009`, `BrandedHtmlPdfExporter` con logo/colores del socio) y `AesGcmTokenCipher` (`AES-256-GCM` para Google Sheets por socio `RNF-008`).
- UI `/dashboard`: selector de área (**Negocio Común | Negocio Propio | Consolidado**) y moneda (**PEN | USD**).
