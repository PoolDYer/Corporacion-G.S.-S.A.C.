# Tareas — Spec 000 (Sprint 1)

## Bloque A — Spec Kit y Configuración Base
- [x] **T001** Instalar `specify-cli` vía `uv` e inicializar `.specify/` con integración Antigravity (`agy`).
- [x] **T002** Ratificar `.specify/memory/constitution.md` (v1.0.0) con los 7 principios fundamentales.
- [x] **T003** Crear `specs/000-bootstrap-constitution/{spec.md,plan.md,tasks.md}`.
- [ ] **T004** Inicializar `package.json`, `tsconfig.json`, `next.config.ts`, `.env.example` e instalar dependencias.
- [ ] **T005** Configurar `.dependency-cruiser.cjs` con las 5 reglas de Monolito Modular y Clean Architecture.

## Bloque B — Shared Kernel (Dominio Puro — 0 dependencias externas)
- [ ] **T006** Implementar `src/shared-kernel/result.ts` y `src/shared-kernel/errors.ts`.
- [ ] **T007** Implementar Value Objects: `MoneyCents`, `InterestBps`, `StockQuantity`, `HexColor` (WCAG 2.1), `TenantSlug`, `DomainHost`, `identifiers`.
- [ ] **T008** Implementar `DomainEvent`, `InProcessEventBus`, `LimaClock` (lunes–domingo `America/Lima`) y puertos `IUnitOfWork`.
- [ ] **T009** Crear `src/shared-kernel/index.ts` (barrel público).

## Bloque C — Esqueleto Monolito Modular, App Next.js, Docker y CI
- [ ] **T010** Crear estructura de los 8 módulos (`domain/`, `application/`, `infrastructure/`, `interface/`, `public-api.ts`) y `src/composition/index.ts`.
- [ ] **T011** Crear `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` y `src/app/api/health/route.ts`.
- [ ] **T012** Crear `docker-compose.yml` (PostgreSQL 17 dev) y `.github/workflows/ci.yml`.

## Bloque D — Pruebas (Fase 4 — Sprint 1) y Documentación
- [ ] **T013** Escribir pruebas unitarias completas del `shared-kernel` en `tests/unit/shared-kernel/*.test.ts`.
- [ ] **T014** Ejecutar Quality Gates: `npm run typecheck`, `npm run arch:check`, `npm test` (con cobertura), `npm run build` y `npm audit --omit=dev`.
- [ ] **T015** Documentar `docs/fase-3-desarrollo/sprint-1.md` y `docs/fase-4-pruebas/sprint-1.md` con evidencia real y subir commits atómicos a GitHub.
