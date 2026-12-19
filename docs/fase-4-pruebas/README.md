# Fase 4 — Pruebas Completas y Aseguramiento de Calidad (SCRUM + SDD)

Esta fase agrupa la **estrategia integral de pruebas de todo tipo** y el registro verificable por Sprint (`sprint-1.md` a `sprint-7.md`), trazado directamente a los [Criterios de Calidad y Métricas (`MQ-01` a `MQ-18`)](../fase-1-analisis-requisitos/09-criterios-de-calidad.md).

## Pirámide y tipos de pruebas obligatorias

```mermaid
flowchart TB
    L5["7. Operación y DR: Carga 21+ usuarios + Simulacro pg_restore + Uptime Kuma"]
    L4["6. E2E y Experiencia: Playwright Desktop/Móvil + Lighthouse PWA + axe-core WCAG AA"]
    L3["5. Seguridad OWASP y TLS: CSRF Origin, XSS, Upload sharp, Formula Injection, Caddy ask fail-closed"]
    L2["4. Concurrencia y Transacciones: Ventas paralelas FOR UPDATE + Entregas advisory lock por área"]
    L1B["3. Integración y Aislamiento RLS: PostgreSQL 17 real (Socio A vs B, platform_admin_db, suspensión)"]
    L1A["2. Arquitectura Estática: dependency-cruiser (0 violaciones) + TypeScript strict + npm audit"]
    L0["1. Unitarias de Dominio: MoneyCents, fórmulas exactas, Value Objects, Policies (≥ 90 % cobertura)"]

    L0 --> L1A --> L1B --> L2 --> L3 --> L4 --> L5
```

## Registro de pruebas por Sprint

| Sprint | Tipos de prueba ejecutados | Métricas verificadas | Estado | Evidencia |
|---|---|---|---|---|
| **Sprint 1** | Estáticas (`arch:check`, `typecheck`, `build`), Unitarias `shared-kernel` (Value Objects, `MoneyCents`, WCAG, `Result`, `EventBus`) | `MQ-04`, `MQ-06`, `MQ-08`, `MQ-13`, `MQ-15`, `MQ-18` | ✅ Aprobado | [sprint-1.md](./sprint-1.md) |
| **Sprint 2** | Integración PostgreSQL real, Aislamiento RLS (`app_user` vs `platform_admin_db`), Suspensión/Reactivación atómica, Unitarias `platform-admin` | `MQ-01`, `MQ-02`, `MQ-03`, `MQ-08`, `MQ-15` | ✅ Aprobado | [sprint-2.md](./sprint-2.md) |
| **Sprint 3** | Seguridad Auth/CSRF/RateLimit, Contraste WCAG AA, Magic Bytes, PWA (`manifest`, `sw.js`, `Network-Only`), Caddy `/api/caddy/ask` *fail-closed* | `MQ-05`, `MQ-13`, `MQ-14`, `MQ-15` | ✅ Aprobado | [sprint-3.md](./sprint-3.md) |
| **Sprint 4** | Unitarias e Integración de catálogo vacío, parámetros independientes entre socios, ajuste optimista de stock, BCRP + PEN/USD congelado | `MQ-01`, `MQ-02`, `MQ-06`, `MQ-08`, `MQ-15` | ✅ Aprobado | [sprint-4.md](./sprint-4.md) |
| **Sprint 5** | Regresión de fórmulas comerciales, Concurrencia masiva (10 ventas simultáneas), Idempotencia, Advisory Lock de entregas, RLS | `MQ-01`, `MQ-02`, `MQ-06`, `MQ-07`, `MQ-15` | ✅ Aprobado | [sprint-5.md](./sprint-5.md) |
| **Sprint 6** | Unitarias e Integración Kárdex costo promedio, Alertas presupuesto 80/100 %, Consolidado individual, Formula Injection, AES-256-GCM, RLS | `MQ-01`, `MQ-02`, `MQ-06`, `MQ-08`, `MQ-15` | ✅ Aprobado | [sprint-6.md](./sprint-6.md) |
| **Sprint 7** | **Suite Completa Final:** Auditoría OWASP y `FORCE RLS` global (29/29 tablas, 22/22 bloqueo Admin), E2E multi-socio completo + Backup/Restore, Benchmark 21 usuarios en 7 socios (`P95 ≤ 36 ms`), `npm audit` (0), `arch:check` (0), `next build` (29 rutas) | `MQ-01` a `MQ-18` (46/46 pruebas, 91.41 % cob.) | ✅ Aprobado | [sprint-7.md](./sprint-7.md) |

## Política de evidencia
Cada archivo `sprint-N.md` de esta carpeta registra exclusivamente **resultados reales ejecutados** (comandos corridos, conteo de pruebas pasadas/fallidas, cobertura real, defectos encontrados y su resolución). Nunca se reportan pruebas como aprobadas sin haberlas ejecutado.
