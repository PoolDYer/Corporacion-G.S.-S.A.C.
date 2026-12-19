# Plan Técnico — Spec 005 (`commerce-common`)

- Migración `db/migrations/003_commerce_common.sql`: `venta`, `venta_item`, `venta_perdida`, `entrada`, `entrada_item`, `pago_financiamiento`, `gasto`, `tesoreria`, `apertura_caja`, `entrega_caja`, `mov_banco`, `audit_log` — todas con `FORCE ROW LEVEL SECURITY` para `app_user` y **0 grants** para `platform_admin_db`.
- `domain/`: `CommerceFormulaService` (fórmulas exactas en `bigint` céntimos para caja diaria/semanal/mensual, límites acumulados efectivo/Yape, financiamiento, cuenta corriente y ganancias).
- `application/`: `CommerceCommonUseCases` (ventas atómicas con pérdidas e idempotencia, entradas por lote, abonos financiamiento, gastos operativos/fijos, apertura única, entregas efectivo/Yape, cuenta corriente, resumen financiero/ganancias).
- `infrastructure/`: `PgCommerceRepository` usando `PostgresSocioUnitOfWork` (con `areaLockId` en operaciones de caja/entregas y `FOR UPDATE` ordenado en stock/financiamiento).
- `interface/`: `/api/commerce/sales`, `/api/commerce/receipts`, `/api/commerce/financing`, `/api/commerce/cash`, `/api/commerce/bank`, `/api/commerce/summary`.
