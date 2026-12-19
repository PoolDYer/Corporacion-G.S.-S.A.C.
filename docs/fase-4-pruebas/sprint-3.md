# Fase 4 — Pruebas del Sprint 3 (Auth por Host, Rate Limit, Marca WCAG AA, PWA y Caddy Ask)

- **Estado:** ✅ Aprobado (27/27 pruebas pasadas, 0 fallos, 0 defectos P0/P1)
- **Fecha de ejecución:** 2026-12-19
- **Sprint evaluado:** [`docs/fase-3-desarrollo/sprint-3.md`](../fase-3-desarrollo/sprint-3.md) (`Specs 002 y 003`)

---

## 1. Resumen ejecutivo de resultados

| Tipo de prueba | Comando ejecutado | Resultado | Detalle real |
|---|---|---|---|
| **Tipado estricto (TypeScript)** | `npm run typecheck` | ✅ PASS | **0 errores** |
| **Fronteras Monolito Modular (`MQ-15`)** | `npm run arch:check` | ✅ PASS | **0 violaciones** (88 módulos, 217 dependencias) |
| **Pruebas Unitarias + Integración PostgreSQL** | `npm test` | ✅ PASS | **27/27 pruebas pasadas**, 7 suites, 0 fallos (`10.26 s`) |
| **Build de producción Next.js** | `npm run build` | ✅ PASS | Compilación exitosa (`/login`, `/offline`, `/suspendido`, `/manifest.webmanifest`, `/api/caddy/ask`, `/api/branding`, `/api/domains`, `/api/auth/*`) |

---

## 2. Cobertura de escenarios críticos verificados

- **Autenticación y Rate Limit (`tests/integration/sprint3-auth-branding-caddy.test.ts`):**
  - ✅ Usuario de Socio Alfa intentando ingresar en el dominio de Socio Beta → rechazado `403` sin revelar existencia.
  - ✅ Cambio obligatorio de contraseña temporal (`must_change_password = true → false`).
  - ✅ 10 intentos fallidos consecutivos en < 15 min → intento 11 bloqueado con **HTTP `429`** (`RNF-005`).
  - ✅ Alta de colaborador con permiso granular por `(area_tipo, modulo)` bajo `ModulePermissionPolicy`.
- **Marca Blanca, Magic Bytes y PWA (`tests/unit/branding-domains/branding-caddy.test.ts`):**
  - ✅ Las 6 plantillas predefinidas cumplen contraste **WCAG AA ≥ 4.5:1** (`MQ-13`); paletas ilegibles rechazadas (`400`).
  - ✅ Validación por *magic bytes* acepta PNG/JPEG/WebP y rechaza `<svg><script>` disfrazados (`RNF-009`).
  - ✅ `public/sw.js` verificado con política **`Network-Only`** en `/api/*`, fallback `/offline` y `PURGE_CACHES` (`MQ-14`, `RNF-029`).
- **Dominios Propios y Caddy On-Demand TLS (`MQ-05`):**
  - ✅ Dominio propio sin verificar y dominios ajenos → `/api/caddy/ask` responde **`404` (100 % rechazados)**.
  - ✅ Tras verificación `CNAME` → Caddy responde **`200`** y `ResolveTenantByHostUseCase` resuelve al socio correcto.
  - ✅ Suspender socio invalida caché LRU al instante (`estado = 'SUSPENDIDO'`).
