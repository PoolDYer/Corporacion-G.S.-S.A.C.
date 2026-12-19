# Fase 3 — Sprint 2: Núcleo Multi-Tenant, Roles RLS y Consola de Plataforma

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Spec SDD asociada:** [`specs/001-platform-socios-rls/`](../../specs/001-platform-socios-rls/spec.md) (`spec.md`, `plan.md`, `tasks.md`)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-2.md`](../fase-4-pruebas/sprint-2.md)

---

## 1. Objetivo del Sprint (Sprint Goal)

Construir el núcleo de aislamiento multi-tenant en PostgreSQL (**roles separados + `FORCE ROW LEVEL SECURITY`**) y entregar completo el módulo **`platform-admin`** bajo Clean Architecture + SOLID, habilitando la consola exclusiva en `/admin` para dar de alta, suspender, reactivar y restablecer contraseñas de socios con **cero acceso a datos financieros**.

---

## 2. Entregables construidos

### 2.1 Base de Datos, Roles y RLS Forzado (`db/` + `scripts/`)
- [`db/migrations/001_roles_and_core_schema.sql`](../../db/migrations/001_roles_and_core_schema.sql):
  - Roles de runtime con mínimo privilegio: `app_user` (`NOBYPASSRLS`) y `platform_admin_db` (`NOBYPASSRLS`).
  - Tablas creadas: `schema_migrations`, `platform_admin`, `platform_session`, `socio`, `socio_evento`, `marca`, `dominio`, `area`, `usuario`, `usuario_permiso`, `sesion`, `login_attempt` y `producto`.
  - `FORCE ROW LEVEL SECURITY` en todas las tablas de socio/negocio usando `NULLIF(current_setting('app.socio_id', true), '')::uuid`.
  - `REVOKE ALL` global + `GRANT` mínimo: `platform_admin_db` **no tiene permisos** sobre `producto` (ni ninguna tabla financiera futura).
- Runners CLI idempotentes: `scripts/db-migrate.ts` (`npm run db:migrate`) y `scripts/db-seed-admin.ts` (`npm run db:seed-admin`).

### 2.2 Infraestructura Transversal (`src/infrastructure/`)
- `src/infrastructure/db/pools.ts`: pools separados para `DATABASE_APP_URL` (`app_user`) y `DATABASE_PLATFORM_ADMIN_URL` (`platform_admin_db`).
- `src/infrastructure/db/pg-socio-unit-of-work.ts`: `PostgresSocioUnitOfWork` que abre transacción, aplica `SET LOCAL app.socio_id` y opcionalmente `pg_advisory_xact_lock(hashtext(areaId))`.
- `src/infrastructure/crypto/scrypt-hasher.ts`: `scrypt` (salt 16 bytes, comparación constante `timingSafeEqual`), generador de claves temporales (16 caracteres) y tokens de sesión SHA-256.
- Reglas actualizadas en `.dependency-cruiser.cjs` prohibiendo que `domain/`, `application/` y `shared-kernel/` importen `src/infrastructure/`.

### 2.3 Módulo `platform-admin` (4 Capas Clean Architecture)
- **`domain/` (0 dependencias externas):**
  - `entities/socio.ts` (`SocioSummary`, `SocioStatus`, `SocioEventRecord`, `ProvisionSocioBundle`).
  - `services/socio-provisioner.ts`: `SocioProvisionerFactory` aprovisiona atómicamente socio + marca inicial + subdominio + 2 áreas con catálogos vacíos (`COMUN` con `CORP. G.S. S.A.` y `200 bps`, `PROPIO` genérico) + dueño inicial.
  - `ports/platform-admin.ports.ts`: interfaces segregadas `ISocioLifecycleRepository`, `IPlatformAdminAuthRepository`, `IPasswordHasher`, `IIdGenerator`.
- **`application/`:**
  - `CreateSocioUseCase`, `SuspendSocioUseCase`, `ReactivateSocioUseCase`, `ResetOwnerPasswordUseCase`, `ListSociosUseCase`, `AuthenticatePlatformAdminUseCase`.
- **`infrastructure/`:**
  - `PgSocioLifecycleRepository` (transacciones atómicas de alta, suspensión con `DELETE FROM sesion WHERE socio_id = $1`, reactivación y reset de clave) y `PgPlatformAdminAuthRepository`.
- **`interface/` + `src/app/`:**
  - Validadores Zod (`schemas.ts`) y guard HTTP (`platform-admin-session.ts`: cookie `gs_platform_session` `HttpOnly/SameSite=Lax/Secure`, verificación CSRF `Origin ↔ Host`).
  - 8 endpoints en `src/app/api/platform-admin/*` (`login`, `logout`, `me`, `socios`, `socios/[id]/suspend`, `socios/[id]/reactivate`, `socios/[id]/reset-password`, `socios/[id]/events`).
  - Consola UI en `/admin` (`PlatformAdminConsole.tsx`): alta con visualización única de contraseña temporal, tabla de estado `ACTIVO/SUSPENDIDO`, suspensión con motivo obligatorio, reactivación, reset de clave y estado de BD (sin ningún dato financiero).

---

## 3. Cierre y Retrospectiva del Sprint 2

- **Completado:** 12/12 tareas (`T101` a `T112`) conforme a DoD.
- **Resultado de Quality Gates:** 21/21 pruebas en verde (incluyendo `MQ-01`, `MQ-02`, `MQ-03` reales sobre PostgreSQL), cobertura global **95.04 %**, 0 violaciones arquitectónicas en 64 módulos.
- **Siguiente paso (Sprint 3 — Specs `002` y `003`):** módulo `identity-access` (login de socios/colaboradores por Host, cambio obligatorio de clave temporal, rate limit, `ModulePermissionPolicy`, cadena de guards HTTP) + módulo `branding-domains` (marca blanca CSS + WCAG AA, logos con `sharp`, PWA dinámica `manifest.ts` + `/sw.js` + `/offline`, subdominios y dominios propios con `/api/caddy/ask`).
