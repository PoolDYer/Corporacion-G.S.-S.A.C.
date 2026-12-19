# Tareas — Spec 001 (Sprint 2)

## Bloque A — PostgreSQL 17, Migraciones y Roles RLS
- [x] **T101** Configurar runner idempotente `scripts/db-migrate.ts`, `scripts/db-seed-admin.ts` y PGlite embebido para pruebas PostgreSQL locales sin dependencia del daemon Docker.
- [x] **T102** Escribir migración `db/migrations/001_roles_and_core_schema.sql` con roles `app_user` (`NOBYPASSRLS`) y `platform_admin_db`, tablas base, tabla `producto` y políticas `FORCE ROW LEVEL SECURITY`.
- [x] **T103** Implementar infraestructura transversal: `src/infrastructure/db/{types,pools,pg-socio-unit-of-work}.ts` y `src/infrastructure/crypto/scrypt-hasher.ts`.

## Bloque B — Módulo `platform-admin` (Clean Architecture)
- [x] **T104** `domain/`: entidades `Socio` / `SocioEvent`, `SocioProvisionerFactory` y puertos segregados.
- [x] **T105** `application/`: casos de uso (`CreateSocio`, `SuspendSocio`, `ReactivateSocio`, `ResetOwnerPassword`, `ListSocios`, `AuthenticatePlatformAdmin`).
- [x] **T106** `infrastructure/`: `PgSocioLifecycleRepository`, `PgPlatformAdminAuthRepository` y `CryptoIdGenerator` sobre `platform_admin_db`.
- [x] **T107** `interface/` y `src/app/`: Route Handlers `/api/platform-admin/*` (cookie `HttpOnly` `gs_platform_session`, validación `Origin` CSRF) + Consola UI `/admin`.
- [x] **T108** Actualizar `src/composition/platform-admin.factory.ts` y `src/modules/platform-admin/public-api.ts`.

## Bloque C — Pruebas Reales (Fase 4 — Sprint 2) y Documentación
- [x] **T109** Escribir pruebas unitarias de dominio y aplicación (`tests/unit/platform-admin/lifecycle.test.ts`).
- [x] **T110** Escribir y ejecutar pruebas de integración y RLS reales en PostgreSQL (`tests/integration/rls-isolation.test.ts`: `MQ-01`, `MQ-02`, `MQ-03`).
- [x] **T111** Ejecutar todos los Quality Gates (`typecheck`, `arch:check`, `test:coverage`, `npm audit`, `build`).
- [x] **T112** Documentar `docs/fase-3-desarrollo/sprint-2.md` y `docs/fase-4-pruebas/sprint-2.md` con evidencia real y subir commits atómicos a GitHub.
