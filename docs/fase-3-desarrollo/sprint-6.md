# Fase 3 — Sprint 6: Negocio Propio, Presupuestos, Consolidado Individual y Reportes con Marca

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Specs SDD asociadas:** [`specs/006-generic-business-budgets/`](../../specs/006-generic-business-budgets/spec.md) y [`specs/007-consolidated-reports/`](../../specs/007-consolidated-reports/spec.md)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-6.md`](../fase-4-pruebas/sprint-6.md)

---

## 1. Entregables construidos

### 1.1 Migración SQL (`db/migrations/004_generic_and_budgets.sql`)
- 7 nuevas tablas con `FORCE ROW LEVEL SECURITY` para `app_user` y **0 permisos** para `platform_admin_db`: `categoria`, `mov_recurrente`, `mov_financiero`, `kardex`, `presupuesto`, `presupuesto_alerta` y `google_conexion`.

### 1.2 Módulo `generic-business` (Spec 006)
- `RUBRO_TEMPLATES`: plantillas de categorías editables (comercio, servicios, restaurante, transporte) que se **copian** al espacio del socio sin compartirse.
- `KardexCostService`: cálculo exacto de **Costo Promedio Ponderado (`CPP`)** en enteros `bigint` (`RN-029`).
- `GenericBusinessUseCases` + `PgGenericBusinessRepository`: categorías, ingresos/gastos multi-moneda (emitiendo `ExpenseRecorded`), Kárdex con vínculo opcional a movimiento financiero y resumen por período.

### 1.3 Módulo `budgets-analytics` y Dashboard Consolidado (Specs 006 y 007)
- `BudgetThresholdService` + `PgBudgetsAnalyticsRepository`: presupuestos mensuales `AAAA-MM` para ambas áreas con alertas persistentes `WARNING_80` (≥ 80 %) y `EXCEEDED_100` (≥ 100 %).
- `ConsolidatedSocioReport`: suma `Ganancia_Comun + Ganancia_Propio` estrictamente para un solo `socio_id`.
- **Exportadores Strategy (`IReportExporter`):**
  - `SpreadsheetReportExporter` (CSV/Excel con `escapeSpreadsheetFormula` contra Formula Injection `RNF-009`).
  - `BrandedPdfHtmlExporter` (reporte imprimible/PDF con nombre y color primario del socio).
- `AesGcmTokenCipher`: cifrado autenticado `AES-256-GCM` para credenciales OAuth individuales de Google Sheets (`RNF-008`).
- Endpoints `/api/consolidated`, `/api/reports/export` y tablero `/dashboard` con selector de área (`Consolidado | Negocio Común | Negocio Propio`) y purga de Service Worker al salir.
