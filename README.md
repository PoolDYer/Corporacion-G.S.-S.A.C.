# Plataforma Multi-Socio — Corporación G.S. S.A.C.

Sistema web empresarial **multi-tenant de marca blanca** diseñado para **Corporación G.S. S.A.C.** (7 socios iniciales con escalabilidad a N socios y sus colaboradores), construido bajo una arquitectura de **Monolito Modular + Clean Architecture + SOLID + Patrones de Diseño** y metodología **Spec-Driven Development (SDD) con GitHub Spec Kit**.

## Propuesta de valor

- **Un solo sistema, múltiples identidades:** cada socio personaliza su nombre de panel, logotipos, paleta de colores (con validación WCAG AA), tipografía, PWA instalable, subdominio gratuito y **dominio propio opcional con HTTPS automático** (Caddy On-Demand TLS).
- **Dos áreas de negocio por socio:**
  1. **Negocio Común (Motor Comercializadora):** catálogo propio creado desde cero, ventas con pagos mixtos (efectivo/Yape/transferencia/deuda), pérdidas, control de entrada (contado/crédito con proveedor `CORP. G.S. S.A.` e interés `2 %` editables por socio sin afectar a los demás), financiamiento, caja, entregas al dueño, cuenta corriente, presupuestos y ganancias.
  2. **Negocio Propio (Motor Genérico):** rubro independiente por socio, categorías personalizables, ingresos/gastos, comprobantes, inventario general con kárdex (costo promedio ponderado) y presupuestos.
- **Privacidad absoluta:** aislamiento forzado a nivel de base de datos (**PostgreSQL 17 Row Level Security** + roles separados). No existen totales del grupo, rankings ni comparativos; el Administrador de la plataforma únicamente crea, desactiva y reactiva socios sin acceso a cifras financieras.
- **Multi-moneda PEN / USD:** aritmética exacta en céntimos enteros (`bigint`) y tipo de cambio oficial del **BCRP** congelado por operación.
- **Software 100 % gratuito / open source:** autoalojado con Docker Compose en un VPS económico (Hostinger KVM 2 — São Paulo).

---

## Arquitectura del Sistema

![Arquitectura del Sistema — Monolito Modular y Clean Architecture](./docs/diagramas/arquitectura-sistema.svg)

> Explorar en modo interactivo (claro/oscuro + vistas guiadas): [arquitectura-sistema.html](./docs/diagramas/arquitectura-sistema.html)

---

## Documentación de Ingeniería (`docs/`)

La documentación completa se encuentra organizada por fases en [`docs/README.md`](./docs/README.md):

### [Fase 1 — Análisis de Requisitos](./docs/fase-1-analisis-requisitos/README.md)
- [01 — Visión y Alcance](./docs/fase-1-analisis-requisitos/01-vision-y-alcance.md)
- [02 — Actores, Roles y Permisos](./docs/fase-1-analisis-requisitos/02-actores-roles-y-permisos.md)
- [03 — Requisitos Funcionales (`RF-001` a `RF-067`, incluye PWA)](./docs/fase-1-analisis-requisitos/03-requisitos-funcionales.md)
- [04 — Requisitos No Funcionales (`RNF-001` a `RNF-029`)](./docs/fase-1-analisis-requisitos/04-requisitos-no-funcionales.md)
- [05 — Historias de Usuario (`EP-01` a `EP-09`, `HU-001` a `HU-036`)](./docs/fase-1-analisis-requisitos/05-historias-de-usuario.md)
- [06 — Casos de Uso Críticos (`CU-01` a `CU-10`)](./docs/fase-1-analisis-requisitos/06-casos-de-uso.md)
- [07 — Reglas de Negocio y Fórmulas Financieras (`RN-001` a `RN-030`)](./docs/fase-1-analisis-requisitos/07-reglas-de-negocio-y-formulas.md)
- [08 — Glosario Ubicuo y Matriz de Trazabilidad](./docs/fase-1-analisis-requisitos/08-glosario-y-matriz-trazabilidad.md)
- [09 — Criterios de Calidad, Quality Gates, DoR y DoD](./docs/fase-1-analisis-requisitos/09-criterios-de-calidad.md)

### [Fase 2 — Diseño del Sistema y Arquitectura](./docs/fase-2-diseno-sistema/README.md)
- [01 — Estilo Arquitectónico: Monolito Modular](./docs/fase-2-diseno-sistema/01-estilo-arquitectonico-monolito-modular.md)
- [02 — Clean Architecture y Principios SOLID](./docs/fase-2-diseno-sistema/02-clean-architecture-y-solid.md)
- [03 — Patrones Arquitectónicos y de Diseño](./docs/fase-2-diseno-sistema/03-patrones-arquitectonicos-y-diseno.md)
- [04 — Arquitectura Multi-Tenant y Seguridad (RLS)](./docs/fase-2-diseno-sistema/04-arquitectura-multitenant-y-seguridad.md)
- [05 — Diseño de Base de Datos](./docs/fase-2-diseno-sistema/05-diseno-base-de-datos.md)
- [06 — Diseño de Marca Blanca, PWA y Dominios Propios](./docs/fase-2-diseno-sistema/06-diseno-marca-blanca-y-dominios.md)
- [07 — Arquitectura de Despliegue VPS y Operaciones](./docs/fase-2-diseno-sistema/07-arquitectura-despliegue-vps-y-operaciones.md)
- [08 — Metodología SDD con Spec Kit y ADRs](./docs/fase-2-diseno-sistema/08-metodologia-sdd-spec-kit-y-adrs.md)

### [Fase 3 — Desarrollo Completo (SCRUM + SDD por Sprints)](./docs/fase-3-desarrollo/README.md)
- ✅ 7 / 7 Sprints completados (`sprint-1.md` a `sprint-7.md`) trazados a GitHub Spec Kit (`specs/000` a `specs/008`), 8 módulos Clean Architecture y empaquetado Docker + Caddy para VPS.

### [Fase 4 — Pruebas Completas (SCRUM + SDD por Sprints)](./docs/fase-4-pruebas/README.md)
- ✅ 46 / 46 pruebas aprobadas (91.41 % cobertura, 0 violaciones arquitectónicas, 0 vulnerabilidades): unitarias, `FORCE RLS` global (29 tablas), concurrencia, OWASP, PWA/WCAG, E2E + Backup/Restore y benchmark de 21 usuarios (`sprint-1.md` a `sprint-7.md`).

### Diagramas Interactivos y SVG (`docs/diagramas/`)
- **Arquitectura del Sistema:** [SVG](./docs/diagramas/arquitectura-sistema.svg) · [Interactivo HTML](./docs/diagramas/arquitectura-sistema.html)
- **Despliegue en VPS:** [SVG](./docs/diagramas/arquitectura-despliegue-vps.svg) · [Interactivo HTML](./docs/diagramas/arquitectura-despliegue-vps.html)
- **Modelo de Datos (ERD):** [SVG](./docs/diagramas/modelo-datos-erd.svg) · [Interactivo HTML](./docs/diagramas/modelo-datos-erd.html)

---

## Stack Tecnológico (100 % Gratuito / Open Source)

| Capa | Tecnología |
|---|---|
| Aplicación | Next.js 16 (App Router) · TypeScript · Zod · Recharts |
| Base de datos | PostgreSQL 17 con Row Level Security (`pg` parametrizado) |
| Arquitectura y calidad | Monolito Modular · Clean Architecture · `dependency-cruiser` · GitHub Spec Kit (SDD) |
| Proxy y SSL | Caddy 2 (On-Demand TLS + Let's Encrypt) |
| Infraestructura | Docker Compose · VPS Hostinger KVM 2 (São Paulo) · Uptime Kuma · `rclone` backups |
| Tipo de cambio | API Pública BCRP (PEN / USD) |
