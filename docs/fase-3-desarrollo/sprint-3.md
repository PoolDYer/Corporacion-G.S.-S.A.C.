# Fase 3 — Sprint 3: Identidad, Marca Blanca (WCAG AA), PWA Multi-Socio y Dominios Propios

- **Estado:** ✅ Completado
- **Fecha:** 2026-12-19
- **Specs SDD asociadas:** [`specs/002-identity-access/`](../../specs/002-identity-access/spec.md) y [`specs/003-branding-domains-pwa/`](../../specs/003-branding-domains-pwa/spec.md)
- **Evidencia de pruebas:** [`docs/fase-4-pruebas/sprint-3.md`](../fase-4-pruebas/sprint-3.md)

---

## 1. Entregables construidos

### 1.1 Módulo `identity-access` (Spec 002)
- **`domain/`:** `AuthenticatedSocioUser`, `ModulePermission`, `ModulePermissionPolicy` (acceso total a `SOCIO_OWNER` y granular por `(area_tipo, modulo)` para `SOCIO_COLLABORATOR`, bloqueando módulos exclusivos de dueño) y puertos segregados.
- **`application/`:** `LoginSocioUserUseCase` (valida `Host ↔ socio`, estado `ACTIVO`, `scrypt` y rate limit persistente 10 intentos / 15 min → HTTP `429`), `ChangePasswordUseCase` (revoca otras sesiones y limpia `must_change_password`), `ManageCollaboratorsUseCase` (respeta `max_colaboradores` configurable).
- **`infrastructure/`:** `PgSocioAuthRepository` (bajo `PostgresSocioUnitOfWork` / RLS) y `PgLoginRateLimiter` (`SELECT ... FOR UPDATE`).
- **Cadena de Guards HTTP (`src/infrastructure/http/socio-guard.ts`):** `verifyCsrfOrigin → HostTenantResolver → SocioStatusGuard → SessionAuthGuard (gs_socio_session) → PasswordChangeGuard → ModulePolicyGuard`.

### 1.2 Módulo `branding-domains` y PWA Multi-Socio (Spec 003)
- **`domain/`:** `WcagContrastPolicy` (≥ 4.5:1 texto, ≥ 3.0:1 UI), 6 plantillas certificadas (`THEME_PRESETS`), `validateImageMagicBytes` (PNG/JPEG/WebP ≤ 5 MB rechazando scripts), `buildBrandCssVariables()`.
- **`application/`:** `ResolveTenantByHostUseCase` con caché LRU invalidada por eventos (`SocioSuspended`, `SocioReactivated`, `BrandingUpdated`), `UpdateBrandingUseCase`, `ManageCustomDomainsUseCase` (verificación `CNAME`), `AuthorizeCaddyDomainUseCase` (*fail-closed* `MQ-05`).
- **`infrastructure/`:** `PgBrandingRepository`, `PgDomainRepository`, `NodeDnsCnameVerifier`, `LruTenantHostCache`.
- **PWA Multi-Socio (`RF-022`, `RF-065`..`RF-067`, `RNF-029`):**
  - `src/app/manifest.ts`: manifiesto dinámico por `Host` (`standalone`, colores e íconos `192/512/maskable` del socio).
  - `src/app/layout.tsx`: inyección SSR de variables CSS por `Host`, `theme-color`, `apple-touch-icon` 180×180 y registro de Service Worker.
  - `public/sw.js`: `Cache-First` en `/_next/static/*`, **`Network-Only` estricto en `/api/*`**, fallback `/offline` y `PURGE_CACHES` en logout/suspensión.
  - Vistas y APIs: `/login`, `/offline`, `/suspendido`, `/api/caddy/ask`, `/api/auth/{login,logout}`, `/api/branding`, `/api/domains`.
