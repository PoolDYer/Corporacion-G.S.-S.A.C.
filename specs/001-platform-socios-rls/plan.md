# Plan Técnico — Spec 001 (Núcleo Multi-Tenant, Roles RLS y Consola de Plataforma)

## 1. Base de Datos y Roles PostgreSQL 17 (`db/migrations/`)

- **`001_roles_and_core_schema.sql`**:
  - Roles de BD (principio de mínimo privilegio):
    - `app_user` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`)
    - `platform_admin_db` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`)
  - Tablas de plataforma y núcleo multi-tenant:
    - `platform_admin`, `platform_session`
    - `socio`, `socio_evento`, `marca`, `dominio`, `area`
    - `usuario`, `usuario_permiso`, `sesion`, `login_attempt`
    - `producto` *(primera tabla de negocio con `socio_id`, `area_id` y `FORCE ROW LEVEL SECURITY` para verificar `MQ-01` y `MQ-02` desde Sprint 2)*
  - Políticas `FORCE ROW LEVEL SECURITY` para `app_user` sobre `marca`, `dominio`, `area`, `usuario`, `usuario_permiso`, `sesion`, `producto` basadas en `NULLIF(current_setting('app.socio_id', true), '')::uuid`.
  - Permisos `GRANT` explícitos: `platform_admin_db` recibe privilegios **exclusivamente** sobre tablas de gestión de plataforma/ciclo de vida y **cero permisos** sobre `producto` (ni ninguna tabla financiera futura).

## 2. Arquitectura Clean del módulo `platform-admin`

- **`domain/` (0 dependencias externas):**
  - `entities/socio.ts`: `Socio`, `SocioStatus`, `SocioEvent`, `ProvisionedSocioBundle`.
  - `services/socio-provisioner.ts`: `SocioProvisionerFactory` (crea el agregado completo validando `TenantSlug`, `HexColor` por defecto y parámetros `CORP. G.S. S.A.` + `200 bps`).
  - `ports/platform-admin.ports.ts`: interfaces segregadas `ISocioLifecycleRepository`, `IPlatformAdminAuthRepository`, `IPasswordHasher`, `IServerHealthReader`.
- **`application/`:**
  - `CreateSocioUseCase`
  - `SuspendSocioUseCase`
  - `ReactivateSocioUseCase`
  - `ResetOwnerPasswordUseCase`
  - `ListSociosUseCase`
  - `AuthenticatePlatformAdminUseCase`
- **`infrastructure/`:**
  - `src/infrastructure/db/pools.ts` y `src/infrastructure/db/pg-socio-unit-of-work.ts` (infraestructura transversal de pools separados y UoW con `SET LOCAL app.socio_id` + `pg_advisory_xact_lock`).
  - `src/infrastructure/crypto/scrypt-hasher.ts` (`scrypt` + salt 16 bytes + `timingSafeEqual` + SHA-256 token hash).
  - `pg/pg-socio-lifecycle.repository.ts` (opera con `platform_admin_db`).
  - `pg/pg-platform-admin-auth.repository.ts` (sesiones `gs_platform_session`).
- **`interface/`:**
  - Validadores Zod y Route Handlers en `src/app/api/platform-admin/*`.
  - Consola UI en `src/app/admin/page.tsx` y `src/modules/platform-admin/interface/components/PlatformAdminConsole.tsx`.
- **`public-api.ts`:** exporta solo tipos públicos y nombres de eventos (`SocioCreated`, `SocioSuspended`, `SocioReactivated`).

## 3. Verificación (Fase 4 — Sprint 2)
- Pruebas unitarias en `tests/unit/platform-admin/lifecycle.test.ts` (repositorio en memoria).
- Pruebas de integración + RLS real en `tests/integration/rls-isolation.test.ts` contra PostgreSQL 17 en Docker (verificando `MQ-01`, `MQ-02`, `MQ-03`).
- `npm run arch:check` verificando 0 violaciones (incluyendo `no-platform-admin-finance`).
