# Plan Técnico — Spec 002 (`identity-access`)

- `domain/`: `SocioUser`, `ModulePermission`, `ModulePermissionPolicy` (Specification/Policy), `RateLimitPolicy` (10 intentos / 15 min), puertos `ISocioAuthRepository` y `ICollaboratorRepository`.
- `application/`: `LoginSocioUserUseCase`, `ChangePasswordUseCase`, `CreateCollaboratorUseCase`, `UpdateCollaboratorPermissionsUseCase`.
- `infrastructure/`: `PgSocioAuthRepository` (usando `app_user` + `PostgresSocioUnitOfWork`), `PgRateLimiter`.
- `interface/`: Cadena de Guards HTTP (`Origin → Host → SocioActive → Session → PasswordChanged → ModulePolicy`) + rutas `/api/auth/{login,logout,me,change-password}` y `/api/collaborators`.
