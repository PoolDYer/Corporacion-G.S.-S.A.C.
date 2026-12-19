# Fase 4 — Pruebas del Sprint 1 (Estáticas, Arquitectura y Unitarias de Dominio)

- **Estado:** ✅ Aprobado (0 fallos, 0 defectos P0/P1)
- **Fecha de ejecución:** 2026-12-19
- **Sprint evaluado:** [`docs/fase-3-desarrollo/sprint-1.md`](../fase-3-desarrollo/sprint-1.md) (`Spec 000`)

---

## 1. Resumen ejecutivo de resultados

| Tipo de prueba | Comando ejecutado | Resultado | Detalle real |
|---|---|---|---|
| **Tipado estricto (TypeScript)** | `npm run typecheck` | ✅ PASS | `next typegen && tsc --noEmit` — **0 errores** |
| **Fronteras Monolito Modular y Clean Arch (`MQ-15`)** | `npm run arch:check` | ✅ PASS | `depcruise src`: **0 violaciones** (30 módulos, 45 dependencias analizadas) |
| **Auditoría de dependencias prod (`MQ-04`)** | `npm audit --omit=dev --audit-level=high` | ✅ PASS | **0 vulnerabilidades** |
| **Pruebas unitarias de Dominio (`MQ-06`, `MQ-08`, `MQ-13`)** | `npm run test:coverage` | ✅ PASS | **15/15 pruebas pasadas**, 3 suites, 0 fallos, duración `789.8 ms` |
| **Build de producción Next.js** | `npm run build` | ✅ PASS | Compilación Turbopack exitosa (`/` estático, `/api/health` dinámico) |

---

## 2. Detalle de casos de prueba ejecutados (15/15)

### Suite 1 — `tests/unit/shared-kernel/money-cents.test.ts` (7 pruebas)
- ✅ `evita errores clásicos de punto flotante (0.1 + 0.2 === 0.30)`
- ✅ `rechaza sumar o restar monedas distintas (PEN vs USD)`
- ✅ `aplica interés de crédito 2 % (200 bps): S/ 200.00 -> S/ 204.00 (RN-021)`
- ✅ `permite tasa personalizada por socio (ej. 3.5 % -> 350 bps) sin afectar default`
- ✅ `convierte USD a PEN congelado con tipo de cambio exacto (RN-030)`
- ✅ `rechaza montos negativos en fromNonNegativeMajor y tipo de cambio <= 0`
- ✅ `formatea importes grandes y negativos con separador de miles`

### Suite 2 — `tests/unit/shared-kernel/value-objects.test.ts` (5 pruebas)
- ✅ `HexColor valida formato #RRGGBB y calcula contraste WCAG AA`
- ✅ `TenantSlug normaliza, bloquea reservados y rechaza guiones dobles`
- ✅ `DomainHost acepta dominios RFC 1123 y rechaza URLs con esquema o puerto`
- ✅ `StockQuantity impide stock negativo y respeta límite máximo`
- ✅ `InterestBps valida rangos 0..10000 y UUIDs tipados rechazan basura`

### Suite 3 — `tests/unit/shared-kernel/kernel-core.test.ts` (3 pruebas)
- ✅ `LimaClock calcula semanas lunes–domingo y mes calendario exacto (RN-002, RN-003)`
- ✅ `InProcessEventBus entrega eventos en orden y permite desuscribirse`
- ✅ `Result helpers (map / flatMap) y DomainErrors exponen códigos HTTP consistentes`

---

## 3. Cobertura real medida (`src/shared-kernel/`)

| Archivo | Líneas % | Ramas % | Funciones % |
|---|---:|---:|---:|
| `errors.ts` | 91.40 % | 96.97 % | 79.41 % |
| `events/domain-event.ts` | 100.00 % | 100.00 % | 100.00 % |
| `events/event-bus.ts` | 100.00 % | 94.74 % | 100.00 % |
| `index.ts` | 100.00 % | 90.91 % | 100.00 % |
| `ports/unit-of-work.ts` | 76.67 % | 66.67 % | 75.00 % |
| `result.ts` | 94.74 % | 96.00 % | 100.00 % |
| `time/lima-clock.ts` | 92.13 % | 86.96 % | 89.47 % |
| `value-objects/domain-host.ts` | 100.00 % | 93.75 % | 100.00 % |
| `value-objects/hex-color.ts` | 100.00 % | 91.67 % | 100.00 % |
| `value-objects/identifiers.ts` | 100.00 % | 95.00 % | 100.00 % |
| `value-objects/interest-bps.ts` | 100.00 % | 94.74 % | 100.00 % |
| `value-objects/money-cents.ts` | 82.86 % | 85.29 % | 80.95 % |
| `value-objects/stock-quantity.ts` | 94.44 % | 95.65 % | 100.00 % |
| `value-objects/tenant-slug.ts` | 100.00 % | 95.00 % | 100.00 % |
| **Total `shared-kernel`** | **92.98 %** | **92.47 %** | **92.89 %** |

---

## 4. Evaluación frente a Métricas de Calidad (`09-criterios-de-calidad.md`)

| Métrica | Umbral Objetivo | Valor Medido | Estado |
|---|---|---|---|
| **MQ-04** Vulnerabilidades prod | `0 critical / 0 high` | `0` | ✅ Cumple |
| **MQ-06** Exactitud aritmética | `0 céntimos` | `0 céntimos` | ✅ Cumple |
| **MQ-08** Cobertura dominio | `≥ 90 %` | `92.98 %` | ✅ Cumple |
| **MQ-13** Validación WCAG AA | `≥ 4.5:1` verificado | Verificado en `HexColor` | ✅ Cumple |
| **MQ-15** Violaciones de fronteras | `0` | `0` (30 módulos) | ✅ Cumple |
| **MQ-18** Trazabilidad SDD | `100 %` | Spec `000` + Constitución + Tests | ✅ Cumple |

---

## 5. Defectos y observaciones
- **Defectos P0 / P1:** 0.
- **Observación menor (informativa):** Next.js advirtió sobre un `package-lock.json` externo en la carpeta de usuario (`C:\Users\tranp_3bhil36`); no afecta compilación ni Docker. Si molesta en desarrollo local, puede fijarse `turbopack.root` en `next.config.ts` en el Sprint 2.
