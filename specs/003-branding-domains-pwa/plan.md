# Plan Técnico — Spec 003 (`branding-domains`)

- `domain/`: `SocioBranding`, `CustomDomain`, `WcagContrastPolicy`, `THEME_PRESETS` (6 temas certificados), `ImageMagicBytesValidator`, `buildCssVariables()`, puertos `IBrandingRepository`, `IDomainRepository`, `IDnsCnameVerifier`, `ITenantHostCache`.
- `application/`: `ResolveTenantByHostUseCase`, `UpdateBrandingUseCase`, `RegisterCustomDomainUseCase`, `VerifyCustomDomainUseCase`, `AuthorizeCaddyDomainUseCase`.
- `infrastructure/`: `PgBrandingRepository`, `PgDomainRepository`, `NodeDnsCnameVerifier`, `LruTenantHostCache`.
- `interface/`: `/api/caddy/ask`, `/api/branding`, `/api/domains`, `/api/domains/verify`, `src/app/manifest.ts`, `public/sw.js`, `src/app/offline/page.tsx`, `src/app/suspendido/page.tsx`, `src/app/login/page.tsx`, `src/app/configuracion/apariencia/page.tsx`.
