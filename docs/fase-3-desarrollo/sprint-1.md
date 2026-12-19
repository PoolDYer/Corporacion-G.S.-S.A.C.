# Fase 3 — Sprint 1: Bootstrap, Constitución SDD, Monolito Modular y Shared Kernel

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Spec SDD asociada:** [`specs/000-bootstrap-constitution/`](../../specs/000-bootstrap-constitution/spec.md) (`spec.md`, `plan.md`, `tasks.md`)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-1.md`](../fase-4-pruebas/sprint-1.md)

---

## 1. Objetivo del Sprint (Sprint Goal)

Montar desde cero la infraestructura de desarrollo, la metodología **SDD con GitHub Spec Kit**, las fronteras verificables del **Monolito Modular + Clean Architecture** y el núcleo puro **`shared-kernel`** con aritmética exacta en céntimos, validación WCAG AA y calendario `America/Lima`, verificando que todos los Quality Gates base pasen en verde.

---

## 2. Entregables construidos

### 2.1 Spec-Driven Development (GitHub Spec Kit)
- Instalación de `specify-cli==1.5.2.dev0` vía `uv` e inicialización en el repositorio con integración Antigravity (`.specify/` y `.agents/skills/speckit-*`).
- Ratificación de la Constitución arquitectónica en [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) (7 principios innegociables).
- Especificación, plan técnico y lista de tareas completadas en `specs/000-bootstrap-constitution/`.

### 2.2 Proyecto Base y Gobernanza Arquitectónica
- **Next.js 16.5.3 + React 19 + TypeScript 5.9** en modo estricto (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `output: "standalone"`).
- **Guardián de fronteras [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs)** con 6 reglas bloqueantes:
  1. `no-circular-dependencies`
  2. `shared-kernel-is-pure`
  3. `domain-is-pure`
  4. `application-no-infra-or-interface`
  5. `no-cross-module-internals`
  6. `no-platform-admin-finance` *(impide en compilación que `platform-admin` importe módulos financieros)*

### 2.3 Shared Kernel (`src/shared-kernel/` — 0 dependencias externas)
| Componente | Archivo | Responsabilidad |
|---|---|---|
| Result Pattern | `src/shared-kernel/result.ts` | `Result<T, E>`, `ok`, `err`, `isOk`, `isErr`, `mapResult`, `flatMapResult`. |
| Errores de Dominio | `src/shared-kernel/errors.ts` | `DomainError`, `ValidationError`, `ConflictError`, `ForbiddenError`, `NotFoundError`, `CurrencyMismatchError`, `InsufficientStockError`, `SocioSuspendedError`, `CashLimitExceededError`. |
| `MoneyCents` | `src/shared-kernel/value-objects/money-cents.ts` | Aritmética exacta en `bigint`, `applyInterestBps` (crédito `2 %` / configurable), conversión `USD → PEN` congelada y formato `S/ #,##0.00` / `US$ #,##0.00`. |
| `InterestBps` | `src/shared-kernel/value-objects/interest-bps.ts` | Tasas en basis points (`0..10000`, default `200`). |
| `StockQuantity` | `src/shared-kernel/value-objects/stock-quantity.ts` | Existencias enteras `0..1_000_000` sin negativos. |
| `HexColor` | `src/shared-kernel/value-objects/hex-color.ts` | Normalización `#rrggbb`, luminancia WCAG 2.1, ratio de contraste y selección automática de texto legible. |
| `TenantSlug` & `DomainHost` | `src/shared-kernel/value-objects/{tenant-slug,domain-host}.ts` | Validación de subdominios con lista de reservados y hostnames RFC 1123. |
| Identificadores | `src/shared-kernel/value-objects/identifiers.ts` | Tipos nominales `TenantId`, `AreaId`, `UserId` con validación UUID. |
| Eventos de Dominio | `src/shared-kernel/events/{domain-event,event-bus}.ts` | Contrato `DomainEvent` + `InProcessEventBus`. |
| Tiempo Oficial | `src/shared-kernel/time/lima-clock.ts` | `LimaClock` en `America/Lima`, semana lunes–domingo y mes calendario. |
| Puertos Transaccionales | `src/shared-kernel/ports/unit-of-work.ts` | `ISocioUnitOfWork`, `ITransactionContext`, `SocioExecutionContext`. |

### 2.4 Estructura del Monolito Modular, Infraestructura Local y CI
- Esqueleto Clean Architecture (`domain/`, `application/`, `infrastructure/`, `interface/`, `public-api.ts`) para los **8 módulos**: `platform-admin`, `identity-access`, `branding-domains`, `areas-catalog`, `commerce-common`, `generic-business`, `budgets-analytics` y `currency`.
- **Composition Root** en `src/composition/index.ts`.
- Endpoints y vistas iniciales: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` y `src/app/api/health/route.ts`.
- Entorno local reproducible en `docker-compose.yml` (PostgreSQL 17 Alpine en `127.0.0.1:5433`) + `.env.example`.
- Pipeline CI en `.github/workflows/ci.yml` ejecutando los Quality Gates automáticos en cada push/PR.

---

## 3. Cierre y Retrospectiva del Sprint 1

- **Completado:** 15/15 tareas (`T001` a `T015`) cumplidas conforme a DoD.
- **Resultado de Quality Gates:** 100 % en verde (ver detalle en [`docs/fase-4-pruebas/sprint-1.md`](../fase-4-pruebas/sprint-1.md)).
- **Siguiente paso (Sprint 2 — Spec `001-platform-socios-rls`):** migraciones SQL multi-tenant, roles PostgreSQL (`migrator_user`, `app_user NOBYPASSRLS`, `platform_admin_db`), `SocioProvisionerFactory`, suspensión/reactivación atómica y consola del `PLATFORM_ADMIN`.
