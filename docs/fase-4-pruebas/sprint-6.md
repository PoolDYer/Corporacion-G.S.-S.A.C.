# Fase 4 — Pruebas del Sprint 6 (Negocio Propio Kárdex, Presupuestos 80/100 %, Consolidado y Reportes)

- **Estado:** ✅ Aprobado (40/40 pruebas pasadas, 0 fallos, 0 defectos P0/P1)
- **Fecha de ejecución:** 2026-12-19
- **Sprint evaluado:** [`docs/fase-3-desarrollo/sprint-6.md`](../fase-3-desarrollo/sprint-6.md) (`Specs 006 y 007`)

---

## 1. Resumen ejecutivo de resultados

| Tipo de prueba | Comando ejecutado | Resultado | Detalle real |
|---|---|---|---|
| **Tipado estricto (TypeScript)** | `npm run typecheck` | ✅ PASS | **0 errores** |
| **Fronteras Monolito Modular (`MQ-15`)** | `npm run arch:check` | ✅ PASS | **0 violaciones** (118 módulos, 328 dependencias) |
| **Suite Unitaria + Integración PostgreSQL** | `npm test` | ✅ PASS | **40/40 pruebas pasadas**, 13 suites, 0 fallos (`14.86 s`) |
| **Build de producción Next.js** | `npm run build` | ✅ PASS | Compilación exitosa (`/dashboard`, `/api/consolidated`, `/api/reports/export`) |

---

## 2. Escenarios críticos verificados en Sprint 6

- ✅ **Kárdex Costo Promedio Ponderado (`RN-029`):** `10@20 + 10@30 → 20@25` validado en unitarias e integración PostgreSQL.
- ✅ **Presupuestos 80 % / 100 % (`RN-030`):** gasto acumulado `S/ 820 / S/ 1,000` activa `WARNING_80` (`82 %`); `+ S/ 200` activa `EXCEEDED_100` (`102 %`).
- ✅ **Consolidado Individual (`HU-033`):** `Común (+S/ 50) + Propio (+S/ 980) = +S/ 1,030` estrictamente aislado por `socio_id`.
- ✅ **Seguridad de exportaciones (`RNF-008`, `RNF-009`):** neutralización de Formula Injection (`=CMD`, `+SUM`, `@`), escape HTML en PDF con color primario del socio, y cifrado autenticado `AES-256-GCM` rechazando payloads manipulados.
- ✅ **Seguridad `MQ-02`:** `platform_admin_db` recibe `42501 permission denied` en `categoria`, `mov_financiero`, `kardex`, `presupuesto`, `presupuesto_alerta` y `google_conexion`.
