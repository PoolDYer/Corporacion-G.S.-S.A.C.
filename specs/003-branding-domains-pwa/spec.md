# Spec 003 — Marca Blanca (WCAG AA), PWA Multi-Socio y Dominios Propios (Caddy)

- **Sprint:** Sprint 3 (Fase 3 + Fase 4)
- **Módulo:** `branding-domains`
- **Requisitos:** `RF-017` a `RF-025`, `RF-065` a `RF-067`, `RNF-006`, `RNF-007`, `RNF-009`, `RNF-013`, `RNF-020`, `RNF-021`, `RNF-029`
- **Historias:** `HU-009`, `HU-010`, `HU-011`, `HU-012` · **Casos de uso:** `CU-03`, `CU-04`
- **Métricas:** `MQ-05`, `MQ-13`, `MQ-14`

## Criterios de aceptación
1. `WcagContrastPolicy` valida contraste `≥ 4.5:1` en texto normal y `≥ 3.0:1` en botones/UI; incluye 6 plantillas certificadas.
2. Variables CSS inyectadas en SSR + caché LRU en memoria invalidada ante `SocioSuspended` y `BrandingUpdated`.
3. Validación por *magic bytes* (PNG/JPEG/WebP ≤ 5 MB) para logotipos e íconos PWA (`180`, `192`, `512`, `maskable`).
4. PWA dinámica: `/manifest.webmanifest` por `Host`, `/sw.js` (`Cache-First` estáticos, **`Network-Only`** estricto en `/api/*`, purga en logout/suspensión) y pantalla `/offline`.
5. Dominios propios: registro `CNAME`, verificación DNS vía puerto `IDnsCnameVerifier`, y `/api/caddy/ask` con política *fail-closed* (`200` solo para hosts verificados o `admin`, `404` en cualquier otro caso o error).
