# Plan Técnico — Spec 000 (Bootstrap, Monolito Modular y Shared Kernel)

## 1. Decisiones técnicas del Sprint 1

- **Runtime:** Next.js 16 (App Router) + React 19 + TypeScript 5 (`strict: true`, `noUncheckedIndexedAccess: true`) + Zod 4 + `pg` + `tsx`.
- **Verificación de arquitectura:** `dependency-cruiser` con reglas explícitas:
  1. `domain-is-pure`: `src/modules/*/domain/**` y `src/shared-kernel/**` no pueden importar capas externas ni librerías de I/O (`next`, `pg`, `react`, `zod`, `node:fs`, etc.).
  2. `application-no-infra-or-interface`: `application/**` no importa `infrastructure/**` ni `interface/**`.
  3. `no-cross-module-internals`: un módulo en `src/modules/<A>/**` nunca importa `src/modules/<B>/(domain|application|infrastructure|interface)/**` (solo `public-api.ts`).
  4. `no-platform-admin-finance`: `src/modules/platform-admin/**` nunca importa `commerce-common`, `generic-business` ni `budgets-analytics`.
  5. `no-circular-dependencies`: cero ciclos en `src/`.
- **Módulos creados (esqueleto Clean Architecture + `public-api.ts`):**
  - `platform-admin`, `identity-access`, `branding-domains`, `areas-catalog`, `commerce-common`, `generic-business`, `budgets-analytics`, `currency`.
- **Shared Kernel (`src/shared-kernel/`):**
  - `result.ts` (`Result<T, E>`, `Ok`, `Err`, helpers `isOk`, `isErr`, `map`, `flatMap`)
  - `errors.ts` (`DomainError`, `ValidationError`, `ConflictError`, `ForbiddenError`, `NotFoundError`, `CurrencyMismatchError`, `InsufficientStockError`, `SocioSuspendedError`)
  - `value-objects/money-cents.ts` (`MoneyCents`, `CurrencyCode`, cálculo exacto `applyBps`, conversión congelada `convertToPen`)
  - `value-objects/interest-bps.ts` (`InterestBps`: `0..10000`, default `200`)
  - `value-objects/stock-quantity.ts` (`StockQuantity`: `0..1_000_000`)
  - `value-objects/hex-color.ts` (`HexColor` + luminancia WCAG 2.1 + `contrastRatio` + `meetsWcagAA`)
  - `value-objects/tenant-slug.ts` (`TenantSlug` con lista de slugs reservados)
  - `value-objects/domain-host.ts` (`DomainHost` RFC 1123 normalizado)
  - `value-objects/identifiers.ts` (`TenantId`, `AreaId`, `UserId`, validación UUID)
  - `events/domain-event.ts` y `events/event-bus.ts` (`IEventBus`, `InProcessEventBus`)
  - `time/lima-clock.ts` (`IClock`, `LimaClock`, cálculo de período diario, semanal lunes–domingo y mensual `AAAA-MM`)
  - `ports/unit-of-work.ts` (`ITransactionContext`, `ISocioUnitOfWork`, `SocioExecutionContext`)
- **Infraestructura local:** `docker-compose.yml` (PostgreSQL 17 Alpine en puerto local `5433` para no colisionar con instalaciones locales) + `.env.example` + `.github/workflows/ci.yml`.
