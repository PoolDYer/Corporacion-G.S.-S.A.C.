# Fase 4 — Pruebas del Sprint 4 (Áreas, Catálogo Vacío, Stock Optimista, Alertas y PEN/USD BCRP)

- **Estado:** ✅ Aprobado (30/30 pruebas pasadas, 0 fallos, 0 defectos P0/P1)
- **Fecha de ejecución:** 2026-12-19
- **Sprint evaluado:** [`docs/fase-3-desarrollo/sprint-4.md`](../fase-3-desarrollo/sprint-4.md) (`Spec 004`)

---

## 1. Resumen ejecutivo de resultados

| Tipo de prueba | Comando ejecutado | Resultado | Detalle real |
|---|---|---|---|
| **Tipado estricto (TypeScript)** | `npm run typecheck` | ✅ PASS | **0 errores** |
| **Fronteras Monolito Modular (`MQ-15`)** | `npm run arch:check` | ✅ PASS | **0 violaciones** (99 módulos, 258 dependencias) |
| **Suite Unitaria + Integración PostgreSQL** | `npm test` | ✅ PASS | **30/30 pruebas pasadas**, 9 suites, 0 fallos (`9.40 s`) |
| **Build de producción Next.js** | `npm run build` | ✅ PASS | Compilación exitosa (`/api/areas`, `/api/catalog/products`, `/api/currency/rate`) |

---

## 2. Escenarios críticos verificados en Sprint 4

- ✅ **Métricas de catálogo (`RN-010`–`RN-013`):** `CAPITAL`, `INVERSION`, `GANANCIA proyectada` y bandera `inversionParcial` cuando falta costo de compra.
- ✅ **Inmutabilidad del stock al editar precios (`RN-007`):** modificar `precioVenta`/`precioCompra` conserva `stock = 15` sin alteración.
- ✅ **Concurrencia optimista en ajuste manual (`CU-09`):** `expectedStock` desactualizado rechazado con HTTP `409`; ajuste válido registra `stock_ajuste`.
- ✅ **Alertas automáticas de stock mínimo (`RF-032`):** bajar a `8 ≤ 10` crea alerta activa; subir a `25 > 10` la resuelve automáticamente.
- ✅ **BCRP ACL y fallback fin de semana (`RNF-019`, `RN-030`):** ignora `"n.d."` el sábado y usa viernes `3.75` congelando `US$ 100.00 = S/ 375.00`.
- ✅ **Seguridad `MQ-02`:** `platform_admin_db` recibe `42501 permission denied` en `stock_ajuste` y `stock_alerta`.
- **Defecto detectado y corregido durante el sprint:** `COALESCE($9, 0)` en `INSERT INTO producto` dedujo `integer vs bigint` (`42P08`) en PostgreSQL real; corregido con cast explícito `COALESCE($9::bigint, 0::bigint)` y re-verificado en verde.
