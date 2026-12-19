# Spec 005 — Motor Negocio Común Completo (Ventas, Entradas, Financiamiento, Caja, Cuenta Corriente y Ganancias)

- **Sprint:** Sprint 5 (Fase 3 + Fase 4)
- **Módulo:** `commerce-common`
- **Requisitos:** `RF-038` a `RF-050`, `RNF-010`, `RNF-011`, `RNF-018`
- **Historias:** `HU-021` a `HU-028`, `HU-036` · **Casos de uso:** `CU-05`, `CU-06`, `CU-07`
- **Métricas:** `MQ-01`, `MQ-02`, `MQ-06`, `MQ-07`, `MQ-08`, `MQ-15`

## Criterios de aceptación
1. **Ventas multi-producto y pérdidas (`CU-05`, `RN-009`, `RN-014`–`RN-018`):** descuento atómico con `SELECT ... FOR UPDATE ORDER BY id`, reversión total si falta stock, idempotencia por `(area_id, idempotency_key)`, equilibrio `total = efectivo + digital + deuda`; pérdidas descuentan stock sin cobrarse al cliente.
2. **Control de entrada y financiamiento (`CU-06`, `RN-019`–`RN-023`):** lotes multi-producto al contado (`saldo=0`) o a crédito aplicando la tasa del área del socio (`area.interes_credito_bps`), abonos bloqueados `FOR UPDATE` validando `fecha >= entrada.fecha` y `0 < monto <= saldo`.
3. **Gastos, aperturas y entregas al dueño (`CU-07`, `RN-024`–`RN-027`):** `total de caja` (diario vs semanal/mensual), `Caja neta`, `Disponible en caja`, apertura única por `(area_id, fecha)`, entregas efectivo/Yape serializadas con `pg_advisory_xact_lock(hashtext(area_id))` (Yape no resta caja física ni ganancias).
4. **Cuenta corriente y ganancias (`RN-028`):** `TOTAL SEMANAL` (lun–dom) + `TOTAL ACUMULADO` histórico; `Ganancia = Ventas − Costo vendido − Gastos operativos − Gastos fijos − Costo pérdidas` con verificación de costos faltantes.
5. **Concurrencia (`MQ-07`):** 10 ventas/entregas simultáneas nunca producen stock negativo ni sobregiros; 2 socios distintos no se bloquean entre sí.
