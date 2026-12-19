# Fase 4 — Pruebas del Sprint 5 (Fórmulas Comercializadora, Concurrencia y RLS)

- **Estado:** ✅ Aprobado (35/35 pruebas pasadas, 0 fallos, 0 defectos P0/P1)
- **Fecha de ejecución:** 2026-12-19
- **Sprint evaluado:** [`docs/fase-3-desarrollo/sprint-5.md`](../fase-3-desarrollo/sprint-5.md) (`Spec 005`)

---

## 1. Resumen ejecutivo de resultados

| Tipo de prueba | Comando ejecutado | Resultado | Detalle real |
|---|---|---|---|
| **Tipado estricto (TypeScript)** | `npm run typecheck` | ✅ PASS | **0 errores** |
| **Fronteras Monolito Modular (`MQ-15`)** | `npm run arch:check` | ✅ PASS | **0 violaciones** (107 módulos, 292 dependencias) |
| **Unitarias + Concurrencia + RLS PostgreSQL** | `npm test` | ✅ PASS | **35/35 pruebas pasadas**, 11 suites, 0 fallos (`12.05 s`) |
| **Build de producción Next.js** | `npm run build` | ✅ PASS | Compilación exitosa (`/api/commerce/{sales,receipts,summary}`) |

---

## 2. Verificación de fórmulas y concurrencia (`MQ-06`, `MQ-07`)

- ✅ **Fórmulas exactas (`tests/unit/commerce-common/formulas.test.ts`):**
  - Caja diaria `2225 − 235 − 33 − 10 = 1947`; semanal `8060 − 235 − 33 = 7792` y `Caja neta = 7637`.
  - Financiamiento contado (`saldo = 0`) y crédito 2 % (`S/ 200 → S/ 204`).
  - Cuenta corriente `TOTAL SEMANAL = 2670` y `TOTAL ACUMULADO = 5340`.
  - Ganancias exactas (`ventas − costo vendido − operativos − fijos − costo pérdidas`) y bandera `pendienteVerificacionCostos`.
- ✅ **Concurrencia real PostgreSQL (`tests/integration/sprint5-commerce-concurrency.test.ts`):**
  - **10 ventas paralelas** (`Promise.all`) de 1 unidad sobre `stock = 3` → exactamente **3 aprobadas, 7 rechazadas (`409`), stock final = `0`** (0 anomalías, `MQ-07`).
  - Deduplicación por `idempotencyKey` sin doble descuento de stock.
  - Entrega acumulada efectivo/Yape con `pg_advisory_xact_lock(area_id)` rechaza sobregiro (`422`).
  - Abonos de financiamiento rechazan fecha anterior al crédito (`400`).
  - `platform_admin_db` recibe `42501 permission denied` en las 7 tablas verificadas (`venta`, `entrada`, `pago_financiamiento`, `gasto`, `entrega_caja`, `mov_banco`, `audit_log`).
