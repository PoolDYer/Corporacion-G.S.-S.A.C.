# Tareas — Spec 005 (Sprint 5)
- [x] **T501** Crear migración `003_commerce_common.sql` (12 tablas con RLS forzado y 0 grants a `platform_admin_db`).
- [x] **T502** Implementar `CommerceFormulaService` puro en `domain/` (todas las fórmulas `RN-014` a `RN-028`).
- [x] **T503** Implementar `CommerceCommonUseCases` + `PgCommerceRepository` con bloqueos `FOR UPDATE`, `pg_advisory_xact_lock`, idempotencia y `audit_log`.
- [x] **T504** Implementar Composition Root y endpoints `/api/commerce/{sales,receipts,summary}`.
- [x] **T505** Pruebas unitarias de fórmulas (`MQ-06`) + integración PostgreSQL de concurrencia (`MQ-07`: 10 ventas paralelas, entregas caja, financiamiento, cuenta corriente, ganancias y `MQ-01`/`MQ-02`).
