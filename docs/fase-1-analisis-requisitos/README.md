# Fase 1 — Análisis de Requisitos

Esta fase define de forma completa, verificable y trazable **qué** debe construir la Plataforma Multi-Socio de **Corporación G.S. S.A.C.**, para **quién** y bajo **qué reglas de negocio y restricciones de calidad**.

## Índice de documentos

| # | Documento | Contenido principal |
|---|---|---|
| 01 | [Visión y Alcance](./01-vision-y-alcance.md) | Problema, visión, objetivos medibles, alcance (dentro y fuera), interesados y restricciones. |
| 02 | [Actores, Roles y Permisos](./02-actores-roles-y-permisos.md) | Definición estricta de roles, separación de privilegios, ciclo de vida de suspensión y permisos pendientes. |
| 03 | [Requisitos Funcionales](./03-requisitos-funcionales.md) | Catálogo completo (`RF-001` a `RF-067`) priorizado con MoSCoW y agrupado por dominio (incluye PWA multi-socio). |
| 04 | [Requisitos No Funcionales](./04-requisitos-no-funcionales.md) | Atributos de calidad medibles (`RNF-001` a `RNF-029`): seguridad RLS, aislamiento, rendimiento, disponibilidad, WCAG, PWA, portabilidad y costos. |
| 05 | [Historias de Usuario](./05-historias-de-usuario.md) | 9 Épicas (`EP-01` a `EP-09`) y 36 Historias de Usuario (`HU-001` a `HU-036`) con criterios de aceptación *Given / When / Then*. |
| 06 | [Casos de Uso](./06-casos-de-uso.md) | Especificación detallada de los casos de uso críticos (`CU-01` a `CU-10`) con flujos principales, alternos, excepciones y diagramas de secuencia. |
| 07 | [Reglas de Negocio y Fórmulas](./07-reglas-de-negocio-y-formulas.md) | Reglas de negocio (`RN-001` a `RN-030`) y formulación matemática exacta en céntimos enteros para inventario, ventas, caja, financiamiento, cuenta corriente, ganancias y PEN/USD. |
| 08 | [Glosario y Matriz de Trazabilidad](./08-glosario-y-matriz-trazabilidad.md) | Lenguaje ubicuo (DDD) y matriz de trazabilidad `RF ↔ HU ↔ RN ↔ Módulo ↔ Spec SDD`. |
| 09 | [Criterios de Calidad](./09-criterios-de-calidad.md) | Estándares ISO 25010 / IEEE 29148, Quality Gates (Go/No-Go), DoR, DoD, severidad de defectos y criterios de salida de fase. |

## Mapa de flujo de Fase 1

```mermaid
flowchart LR
    V["01 Visión y Alcance"] --> A["02 Actores y Roles"]
    A --> RF["03 Requisitos Funcionales"]
    V --> RNF["04 Requisitos No Funcionales"]
    RF --> HU["05 Historias de Usuario"]
    RF --> CU["06 Casos de Uso"]
    RF --> RN["07 Reglas y Fórmulas"]
    HU --> MT["08 Glosario y Matriz de Trazabilidad"]
    CU --> MT
    RN --> MT
    MT --> CAL["09 Criterios de Calidad y Quality Gates"]
    RNF --> CAL
    CAL --> F2["Fase 2: Diseño del Sistema"]
```
