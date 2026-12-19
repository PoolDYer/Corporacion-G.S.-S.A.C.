# Fase 3 — Sprint 5: Motor Negocio Común Completo (`commerce-common`)

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Spec SDD asociada:** [`specs/005-commerce-common/`](../../specs/005-commerce-common/spec.md)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-5.md`](../fase-4-pruebas/sprint-5.md)

---

## 1. Entregables construidos

### 1.1 Migración SQL (`db/migrations/003_commerce_common.sql`)
- 12 tablas de negocio: `venta`, `venta_item`, `venta_perdida`, `entrada`, `entrada_item`, `pago_financiamiento`, `gasto`, `tesoreria`, `apertura_caja`, `entrega_caja`, `mov_banco` y `audit_log`.
- Todas con `FORCE ROW LEVEL SECURITY` para `app_user`, restricciones `CHECK` en BD (`total_pen = efectivo + digital + deuda`, límites de entrega) y **0 permisos** para `platform_admin_db`.

### 1.2 Dominio, Aplicación e Infraestructura (`src/modules/commerce-common/`)
- **`CommerceFormulaService`:** implementación exacta en `bigint` céntimos de `total de caja` (diario vs semanal/mensual), `Caja neta`, `Disponible en caja`, límites acumulados de efectivo y Yape, financiamiento al contado/crédito, cuenta corriente (`TOTAL SEMANAL` / `TOTAL ACUMULADO`) y `Ganancias` con verificación de costos históricos faltantes (`RN-014` a `RN-028`).
- **`CommerceCommonUseCases` + `PgCommerceRepository`:**
  - Ventas multi-producto con pérdidas, idempotencia por `(area_id, idempotency_key)` y bloqueo `SELECT ... FOR UPDATE ORDER BY id` (evita deadlocks y stock negativo).
  - Control de entrada por lote aplicando el proveedor y la tasa `interes_credito_bps` propios del área del socio.
  - Abonos de financiamiento con bloqueo `FOR UPDATE` sobre `entrada`, validando fecha y saldo pendiente.
  - Gastos operativos/fijos (emitiendo evento `ExpenseRecorded` para presupuestos), apertura única por día y entregas acumuladas de efectivo/Yape serializadas con `pg_advisory_xact_lock(hashtext(area_id))`.
  - Cuenta corriente semanal/acumulada, dashboard de ganancias y auditoría en `audit_log`.
- Endpoints `/api/commerce/sales`, `/api/commerce/receipts` y `/api/commerce/summary`.
