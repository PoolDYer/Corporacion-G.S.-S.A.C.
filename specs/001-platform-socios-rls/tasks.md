# Tareas — Spec 001 (Sprint 2)

## Bloque A — PostgreSQL 17, Migraciones y Roles RLS
- [ ] **T101** Levantar PostgreSQL 17 en Docker (`docker compose up -d`) y crear script runner `scripts/db-migrate.ts` y `scripts/db-seed-admin.ts`.
- [ ] **T102** Escribir migración `db/migrations/001_roles_and_core_schema.sql` con roles `app_user` (`NOBYPASSRLS`) y `platform_admin_db`, tablas base, tabla `producto` y políticas `FORCE ROW LEVEL SECURITY`.
- [ ] **T103** Implementar infraestructura transversal: `src/infrastructure/db/pools.ts`, `src/infrastructure/db/pg-socio-unit-of-work.ts` y `src/infrastructure/crypto/scrypt-hasher.ts`.

## Bloque B — Módulo `platform-admin` (Clean Architecture)
- [ ] **T104** `domain/`: entidades `Socio` / `SocioEvent`, `SocioProvisionerFactory` y puertos segregados.
- [ ] **T105** `application/`: casos de uso (`CreateSocio`, `SuspendSocio`, `ReactivateSocio`, `ResetOwnerPassword`, `ListSocios`, `AuthenticatePlatformAdmin`).
- [ ] **T106** `infrastructure/`: `PgSocioLifecycleRepository` y `PgPlatformAdminAuthRepository` sobre `platform_admin_db`.
- [ ] **T107** `interface/` y `src/app/`: Route Handlers `/api/platform-admin/*` (con cookie `HttpOnly` `gs_platform_session` y verificación `Origin` CSRF) + Consola UI `/admin`.
- [ ] **T108** Actualizar `src/composition/` y `src/modules/platform-admin/public-api.ts`.

## Bloque C — Pruebas Reales (Fase 4 — Sprint 2) y Documentación
- [ ] **T109** Escribir pruebas unitarias de dominio y aplicación (`tests/unit/platform-admin/lifecycle.test.ts`).
- [ ] **T110** Escribir y ejecutar pruebas de integración y RLS reales contra PostgreSQL 17 (`tests/integration/rls-isolation.test.ts`: `MQ-01`, `MQ-02`, `MQ-03`).
- [ ] **T111** Ejecutar todos los Quality Gates (`typecheck`, `arch:check`, `test:coverage`, `npm audit`, `build`) y actualizar CI con servicio PostgreSQL 17.
- [ ] **T112** Documentar `docs/fase-3-desarrollo/sprint-2.md` y `docs/fase-4-pruebas/sprint-2.md` con evidencia real y subir commits atómicos a GitHub.
