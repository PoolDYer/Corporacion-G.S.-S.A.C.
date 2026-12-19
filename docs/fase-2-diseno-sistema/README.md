# Fase 2 — Diseño del Sistema y Arquitectura

Esta fase traduce todos los requisitos de la [Fase 1](../fase-1-analisis-requisitos/README.md) en un diseño técnico completo, modular, seguro y preparado para escalar, ejecutado bajo **Spec-Driven Development (SDD) con GitHub Spec Kit**.

## Índice de documentos

| # | Documento | Contenido principal |
|---|---|---|
| 01 | [Estilo Arquitectónico: Monolito Modular](./01-estilo-arquitectonico-monolito-modular.md) | Justificación, 8 Bounded Contexts, `shared-kernel`, reglas de frontera, mapa de eventos, enforcement con `dependency-cruiser` y ruta de evolución. |
| 02 | [Clean Architecture y Principios SOLID](./02-clean-architecture-y-solid.md) | 4 capas por módulo, Regla de Dependencia, Composition Root y ejemplos concretos de S-O-L-I-D en TypeScript. |
| 03 | [Patrones Arquitectónicos y de Diseño](./03-patrones-arquitectonicos-y-diseno.md) | Value Objects, Repository + Unit of Work, Strategy, Factory, Domain Events, Chain of Responsibility, Policy/Specification, Result y ACL. |
| 04 | [Arquitectura Multi-Tenant y Seguridad (RLS)](./04-arquitectura-multitenant-y-seguridad.md) | Aislamiento en 3 capas, RLS real (`app_user` vs `platform_admin_db`), cadena de guards HTTP, suspensión atómica y controles OWASP. |
| 05 | [Diseño de Base de Datos](./05-diseno-base-de-datos.md) | ERD completo por módulo, diccionario de tablas y restricciones, políticas RLS en SQL, advisory locks por área y migraciones. |
| 06 | [Diseño de Marca Blanca y Dominios Propios](./06-diseno-marca-blanca-y-dominios.md) | Motor de temas CSS, validación WCAG AA, PWA dinámica (`manifest.ts`), subdominios wildcard y dominios propios con Caddy On-Demand TLS. |
| 07 | [Arquitectura de Despliegue VPS y Operaciones](./07-arquitectura-despliegue-vps-y-operaciones.md) | Topología Hostinger KVM 2, Docker Compose, Caddyfile, backups `pg_dump` + `rclone`, Uptime Kuma, cron BCRP, CI/CD y runbook de recuperación. |
| 08 | [Metodología SDD con Spec Kit y ADRs](./08-metodologia-sdd-spec-kit-y-adrs.md) | Flujo `constitution → specify → clarify → plan → tasks → analyze → implement`, roadmap de Specs `000`–`008` y Registro de Decisiones (`ADR-001` a `ADR-010`). |

## Diagramas visuales de arquitectura (Archify + SVG)

Los diagramas interactivos (HTML explorables con tema claro/oscuro) y sus exportaciones SVG estáticas para GitHub se encuentran en [`docs/diagramas/`](../diagramas/):

- [Arquitectura del Sistema (Monolito Modular + Clean Architecture)](../diagramas/arquitectura-sistema.svg) · [Versión interactiva HTML](../diagramas/arquitectura-sistema.html)
- [Topología de Despliegue en VPS y Seguridad](../diagramas/arquitectura-despliegue-vps.svg) · [Versión interactiva HTML](../diagramas/arquitectura-despliegue-vps.html)
- [Modelo de Datos Multi-Tenant (ERD)](../diagramas/modelo-datos-erd.svg) · [Versión interactiva HTML](../diagramas/modelo-datos-erd.html)
