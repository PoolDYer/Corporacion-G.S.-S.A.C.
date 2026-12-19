# Fase 3 — Desarrollo Completo (SCRUM + SDD con Spec Kit)

Esta fase ejecuta la construcción integral de la Plataforma Multi-Socio de **Corporación G.S. S.A.C.** combinando entregas incrementales por **Sprints (SCRUM)** con rigor de ingeniería **Spec-Driven Development (GitHub Spec Kit)** sobre arquitectura de **Monolito Modular + Clean Architecture + SOLID**.

## Ciclo SCRUM + SDD por Sprint

```mermaid
flowchart LR
    SP["1. Sprint Planning\nObjetivo + Backlog HU/RF"] --> SDD["2. Ciclo Spec Kit\nspecify → clarify → plan → tasks → analyze"]
    SDD --> DEV["3. Implementación Clean Arch\nDomain → Application → Infra → Interface"]
    DEV --> QA["4. Pruebas Fase 4\nUnit + RLS + E2E + arch:check"]
    QA --> REV["5. Sprint Review & Docs\nfase-3/sprint-N.md + fase-4/sprint-N.md"]
    REV --> PUSH["6. Commits atómicos y Push a GitHub"]
```

## Mapa de Sprints de Desarrollo

| Sprint | Spec(s) SDD | Módulos objetivo | Alcance funcional | Estado | Documento |
|---|---|---|---|---|---|
| **Sprint 1** | `000-bootstrap-constitution` | `shared-kernel`, CI, Docker, arquitectura | Spec Kit, Constitución, Next.js 16 + TS, 8 módulos con fronteras (`dependency-cruiser`), `shared-kernel` completo, PostgreSQL 17 Docker. | ✅ Completado | [sprint-1.md](./sprint-1.md) |
| **Sprint 2** | `001-platform-socios-rls` | `platform-admin` | Esquema multi-tenant, roles BD (`app_user NOBYPASSRLS`, `platform_admin_db`), RLS forzado, `SocioProvisionerFactory`, consola Admin (alta, suspensión atómica, reactivación). | ✅ Completado | [sprint-2.md](./sprint-2.md) |
| **Sprint 3** | `002-identity-access`, `003-branding-domains-pwa` | `identity-access`, `branding-domains` | Auth `scrypt`, sesiones revocables, rate limit, `ModulePermissionPolicy`, guards HTTP, marca blanca CSS + WCAG AA, PWA dinámica (`/sw.js`, `/offline`), subdominios + CNAME + `/api/caddy/ask`. | ✅ Completado | [sprint-3.md](./sprint-3.md) |
| **Sprint 4** | `004-areas-catalog-currency` | `areas-catalog`, `currency` | Selector de 2 áreas, parámetros independientes (`CORP. G.S. S.A.`, `2 %`), catálogo vacío inicial, stock/ajustes optimistas/alertas, ingesta BCRP y PEN/USD congelado. | ✅ Completado | [sprint-4.md](./sprint-4.md) |
| **Sprint 5** | `005-commerce-common` | `commerce-common` | Motor Negocio Común completo: ventas multi-producto + pérdidas + `FOR UPDATE` + idempotencia, entradas por lote contado/crédito, financiamiento/abonos, gastos, apertura, entregas efectivo/Yape (`advisory lock` por área), cuenta corriente, ganancias y trazabilidad. | ✅ Completado | [sprint-5.md](./sprint-5.md) |
| **Sprint 6** | `006-generic-business-budgets`, `007-consolidated-reports` | `generic-business`, `budgets-analytics` | Motor Negocio Propio (categorías por rubro, ingresos/gastos, kárdex costo promedio), presupuestos 80/100 % en ambas áreas, Dashboard Consolidado Individual (`/dashboard`), exportadores Excel/PDF con marca y cifrado `AES-256-GCM` para Google Sheets. | ✅ Completado | [sprint-6.md](./sprint-6.md) |
| **Sprint 7** | `008-vps-hardening-launch` | Infraestructura & Release | Docker producción standalone, Caddyfile On-Demand TLS *fail-closed*, backups `pg_dump`/`rclone`, Uptime Kuma, scheduler BCRP, `load-test.mjs` y cierre de desarrollo. | ✅ Completado | [sprint-7.md](./sprint-7.md) |

## Reglas de trabajo en Fase 3
1. Ningún Sprint inicia código sin su carpeta `specs/NNN-nombre/` (`spec.md`, `plan.md`, `tasks.md`) validada contra `.specify/memory/constitution.md`.
2. Todo Sprint actualiza en paralelo su contraparte de pruebas en [`docs/fase-4-pruebas/sprint-N.md`](../fase-4-pruebas/README.md).
3. Se realizan **commits atómicos** por cada documento, módulo o entregable verificado.
