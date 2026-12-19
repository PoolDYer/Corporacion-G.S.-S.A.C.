# Plan Técnico — Spec 004 (`areas-catalog` y `currency`)

- Migración `db/migrations/002_catalog_and_currency.sql`: tablas `stock_ajuste`, `stock_alerta` (RLS forzado para `app_user`, 0 permisos `platform_admin_db`) y `tipo_cambio` (global sin datos de negocio).
- Módulo `currency`: `ExchangeRate` VO, `BcrpExchangeRateAcl` (parsea JSON BCRP e ignora `"n.d."`), `SyncDailyExchangeRateUseCase`, `ConvertMoneyUseCase`, `PgExchangeRateRepository`.
- Módulo `areas-catalog`: `CatalogMetricsService` (`CAPITAL`, `INVERSION`, `GANANCIA`), `ManageAreasUseCase`, `ManageProductsUseCase`, `AdjustStockOptimisticUseCase`, `StockAlertService`, `PgAreasCatalogRepository`.
- APIs: `/api/areas`, `/api/catalog/products`, `/api/catalog/products/[id]/adjust-stock`, `/api/currency/rate`.
