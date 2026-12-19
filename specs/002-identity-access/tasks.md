# Tareas — Spec 002 (Sprint 3)
- [x] **T201** `domain/`: entidades, `ModulePermissionPolicy`, `RateLimitPolicy` y puertos.
- [x] **T202** `application/`: casos de uso de login, cambio de clave y gestión de colaboradores.
- [x] **T203** `infrastructure/`: repositorios PostgreSQL con `PostgresSocioUnitOfWork` y `PgLoginRateLimiter`.
- [x] **T204** `interface/`: cadena de guards HTTP (`socio-guard.ts`) + endpoints `/api/auth/*`.
- [x] **T205** Pruebas unitarias e integración (login por host, rate limit 10/15m, socio suspendido, permisos).
