# Índice Maestro de Documentación — Corporación G.S. S.A.C.

Bienvenido a la documentación oficial de ingeniería de la **Plataforma Multi-Socio de Corporación G.S. S.A.C.**

## Mapa de lectura recomendado

```mermaid
flowchart LR
    F1["Fase 1: Análisis de Requisitos\n(Qué construimos y bajo qué reglas)"] --> F2["Fase 2: Diseño del Sistema\n(Cómo se estructura, protege y despliega)"]
    F2 --> DIAG["Diagramas Archify\n(Vistas interactivas HTML y SVG)"]
    F2 --> F3["Fase 3: Desarrollo Completo\n(SCRUM + SDD por Sprints)"]
    F3 --> F4["Fase 4: Pruebas Completas\n(Unit, RLS, Concurrencia, E2E, Carga)"]
```

## Estructura de carpetas

```text
docs/
├── README.md                                  # Este índice maestro
├── diagramas/                                 # Diagramas interactivos Archify (.html) y estáticos (.svg)
│   ├── arquitectura-sistema.svg / .html
│   ├── arquitectura-despliegue-vps.svg / .html
│   └── modelo-datos-erd.svg / .html
├── fase-1-analisis-requisitos/                # Especificación completa de negocio y requisitos
│   ├── README.md
│   ├── 01-vision-y-alcance.md
│   ├── 02-actores-roles-y-permisos.md
│   ├── 03-requisitos-funcionales.md
│   ├── 04-requisitos-no-funcionales.md
│   ├── 05-historias-de-usuario.md
│   ├── 06-casos-de-uso.md
│   ├── 07-reglas-de-negocio-y-formulas.md
│   ├── 08-glosario-y-matriz-trazabilidad.md
│   └── 09-criterios-de-calidad.md
└── fase-2-diseno-sistema/                     # Arquitectura, patrones, seguridad, BD, VPS y SDD
    ├── README.md
    ├── 01-estilo-arquitectonico-monolito-modular.md
    ├── 02-clean-architecture-y-solid.md
    ├── 03-patrones-arquitectonicos-y-diseno.md
    ├── 04-arquitectura-multitenant-y-seguridad.md
    ├── 05-diseno-base-de-datos.md
    ├── 06-diseno-marca-blanca-y-dominios.md
    ├── 07-arquitectura-despliegue-vps-y-operaciones.md
    └── 08-metodologia-sdd-spec-kit-y-adrs.md
├── fase-3-desarrollo/                         # Desarrollo SCRUM + SDD dividido por Sprints
│   ├── README.md
│   └── sprint-1.md ... sprint-7.md
└── fase-4-pruebas/                            # Pruebas completas (todo tipo) divididas por Sprints
    ├── README.md
    └── sprint-1.md ... sprint-7.md
```

## Estado actual por fase

| Fase | Estado | Resumen |
|---|---|---|
| **Fase 1 — Análisis de Requisitos** | ✅ Completada | 9 documentos + índice: visión, actores, 67 RF (con PWA), 29 RNF, 36 HU, 10 CU, 30 RN con fórmulas exactas, matriz de trazabilidad y criterios de calidad (ISO 25010, Quality Gates, DoR/DoD). |
| **Fase 2 — Diseño del Sistema** | ✅ Completada | 8 documentos + índice + 3 diagramas Archify (HTML + SVG): Monolito Modular, Clean Architecture, SOLID, 10 patrones, RLS, ERD, Marca Blanca/Caddy, VPS y SDD/ADRs. |
| **Fase 3 — Desarrollo Completo (SCRUM + SDD)** | ✅ Completada | 7 / 7 Sprints entregados (`Specs 000`–`008`), 8 módulos Clean Architecture (119 módulos, 0 violaciones), 4 migraciones SQL, 29 rutas Next.js y stack Docker/Caddy VPS en [`docs/fase-3-desarrollo/`](./fase-3-desarrollo/README.md). |
| **Fase 4 — Pruebas Completas (SCRUM + SDD)** | ✅ Completada | 46 / 46 pruebas aprobadas (16 suites, 91.41 % cobertura): Unit, Arquitectura, `FORCE RLS` (29/29), Concurrencia, OWASP, PWA/WCAG, E2E + Backup/Restore y Benchmark 21 usuarios en [`docs/fase-4-pruebas/`](./fase-4-pruebas/README.md). |
