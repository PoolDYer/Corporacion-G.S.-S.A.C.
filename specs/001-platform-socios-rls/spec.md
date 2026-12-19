# Spec 001 — Núcleo Multi-Tenant, Roles RLS y Consola del Administrador de Plataforma

- **Sprint:** Sprint 2 (Fase 3 + Fase 4)
- **Módulo principal:** `platform-admin` (y persistencia compartida `PostgresSocioUnitOfWork`)
- **Requisitos cubiertos:** `RF-001` a `RF-009`, `RNF-001`, `RNF-002`, `RNF-003`, `RNF-004`, `RNF-018`
- **Historias de usuario:** `HU-001`, `HU-002`, `HU-003`, `HU-004`, `HU-005`
- **Casos de uso:** `CU-01`, `CU-02`
- **Métricas objetivo:** `MQ-01`, `MQ-02`, `MQ-03`, `MQ-08`, `MQ-15`, `MQ-18`

---

## 1. Objetivo

Construir la columna vertebral multi-tenant de **Corporación G.S. S.A.C.** con aislamiento forzado por motor de base de datos (**PostgreSQL 17 RLS** + roles de mínimo privilegio) y la **Consola exclusiva del Administrador de la Plataforma**, permitiendo crear, suspender y reactivar socios con cero acceso a información financiera.

---

## 2. Criterios de aceptación verificables (Given / When / Then)

1. **Alta atómica de socio (`CU-01`, `RF-002`, `RF-003`):**
   - **Dado** un `PLATFORM_ADMIN` autenticado, **cuando** registra un socio con `nombreComercial`, `slug` único y datos del dueño, **entonces** en una sola transacción se crean: `socio (ACTIVO)`, `marca` inicial, `dominio (SUBDOMINIO, verificado=true)`, `area COMUN` (`proveedor_defecto='CORP. G.S. S.A.'`, `interes_credito_bps=200`), `area PROPIO` (`motor='GENERICO'`), usuario `SOCIO_OWNER` con contraseña temporal `scrypt` (`must_change_password=true`) y evento `CREADO` en `socio_evento`. Ambos catálogos inician vacíos.
2. **Suspensión inmediata sin pérdida de datos (`CU-02`, `RF-004`, `RF-005`, `MQ-03`):**
   - **Dado** un socio `ACTIVO` con sesiones abiertas del dueño y colaboradores, **cuando** el `PLATFORM_ADMIN` lo suspende indicando un motivo obligatorio, **entonces** atómicamente cambia a `SUSPENDIDO`, elimina todas las sesiones de ese socio, registra `SUSPENDIDO` en `socio_evento` y conserva intactos todos sus registros de negocio.
3. **Reactivación íntegra (`RF-006`):**
   - **Dado** un socio `SUSPENDIDO`, **cuando** el `PLATFORM_ADMIN` lo reactiva, **entonces** vuelve a `ACTIVO`, se audita `REACTIVADO` y sus usuarios y datos previos permanecen intactos.
4. **Aislamiento RLS en PostgreSQL 17 (`RNF-001`, `MQ-01`):**
   - **Dado** dos socios A y B con registros en tablas de negocio (`producto`), **cuando** el rol `app_user` (`NOBYPASSRLS`) consulta o modifica dentro de `PostgresSocioUnitOfWork(socioA)`, **entonces** lee `0` filas del Socio B y no puede alterar sus datos; sin `SET LOCAL app.socio_id` lee `0` filas.
5. **Prohibición estructural para el Admin de plataforma (`RNF-002`, `HU-005`, `MQ-02`):**
   - **Dado** el rol de BD `platform_admin_db`, **cuando** intenta ejecutar `SELECT/INSERT/UPDATE/DELETE` sobre tablas de negocio (`producto`), **entonces** PostgreSQL rechaza la operación con `permission denied (42501)`.
6. **Restablecimiento de acceso del dueño (`RF-008`, `HU-004`):**
   - **Dado** un socio existente, **cuando** el `PLATFORM_ADMIN` restablece la contraseña del dueño, **entonces** se revocan las sesiones activas del dueño, se genera una nueva clave temporal de ≥ 12 caracteres, se exige cambio en el próximo ingreso y se audita `PASSWORD_RESET`.
