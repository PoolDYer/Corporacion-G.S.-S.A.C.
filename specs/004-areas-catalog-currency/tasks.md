# Tareas — Spec 004 (Sprint 4)
- [x] **T401** Crear migración `002_catalog_and_currency.sql` con RLS forzado y 0 grants a `platform_admin_db`.
- [x] **T402** Implementar módulo `currency` (`BcrpExchangeRateAcl`, `SyncDailyExchangeRateUseCase`, `FreezeCurrencyAmountUseCase`, `PgExchangeRateRepository`).
- [x] **T403** Implementar módulo `areas-catalog` (`CatalogMetricsService`, áreas independientes, CRUD productos, ajuste optimista de stock y alertas de stock mínimo).
- [x] **T404** Implementar Composition Root y endpoints `/api/areas`, `/api/catalog/products`, `/api/currency/rate`.
- [x] **T405** Pruebas unitarias e integración RLS (catálogo vacío, parámetros independientes, conflicto optimista 409, alertas auto-resueltas, BCRP fallback y USD→PEN congelado).
