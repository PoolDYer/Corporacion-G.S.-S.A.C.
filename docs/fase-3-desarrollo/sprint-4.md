# Fase 3 — Sprint 4: Áreas Independientes, Catálogo Vacío, Stock y Multi-Moneda PEN/USD

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Spec SDD asociada:** [`specs/004-areas-catalog-currency/`](../../specs/004-areas-catalog-currency/spec.md)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-4.md`](../fase-4-pruebas/sprint-4.md)

---

## 1. Entregables construidos

### 1.1 Migración SQL (`db/migrations/002_catalog_and_currency.sql`)
- Tablas `stock_ajuste` y `stock_alerta` con `FORCE ROW LEVEL SECURITY` para `app_user` y **0 permisos** para `platform_admin_db`.
- Tabla global `tipo_cambio` (compra/venta BCRP sin datos privados de socios).

### 1.2 Módulo `currency`
- `CurrencyConversionService`: congela `monedaOriginal`, `montoOriginalCents`, `tipoCambio` y `montoPenCents` en `bigint`.
- `BcrpExchangeRateAcl`: consume series oficiales del BCRP (`PD04637PD`/`PD04638PD`), ignora `"n.d."` y cae de forma segura al último día hábil registrado (`RNF-019`).
- `SyncDailyExchangeRateUseCase`, `FreezeCurrencyAmountUseCase` y `PgExchangeRateRepository`.

### 1.3 Módulo `areas-catalog`
- `CatalogMetricsService`: calcula `CAPITAL`, `INVERSION`, `GANANCIA proyectada` y marca `inversionParcial` cuando existen productos con stock sin costo conocido (`RN-010`–`RN-013`).
- `AreasCatalogUseCases`:
  - Renombrar áreas y editar `proveedor_defecto` / `interes_credito_bps` de forma 100 % independiente por socio (`RN-006`).
  - CRUD de productos sobre catálogo vacío inicial (`RN-005`); editar precios **nunca** altera stock (`RN-007`).
  - Ajuste manual de stock con bloqueo optimista (`expectedStock` → HTTP `409` ante cambio concurrente) y trazabilidad en `stock_ajuste` (`CU-09`).
  - Sincronización automática de alertas de stock mínimo (`stock <= stock_minimo` crea alerta; `> stock_minimo` la resuelve automáticamente).
- Endpoints `/api/areas`, `/api/catalog/products` y `/api/currency/rate`.
