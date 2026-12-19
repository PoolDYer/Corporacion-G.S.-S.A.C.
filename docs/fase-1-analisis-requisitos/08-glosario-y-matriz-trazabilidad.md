# 08 — Glosario Ubicuo y Matriz de Trazabilidad

## 1. Glosario Ubicuo (DDD Ubiquitous Language)

Este vocabulario estandariza los términos usados tanto en las conversaciones de negocio como en el código fuente, tablas y especificaciones SDD.

| Término | Definición oficial en el sistema |
|---|---|
| **Plataforma** | El sistema único multi-socio de Corporación G.S. S.A.C. que aloja a todos los socios de forma aislada. |
| **Administrador de la Plataforma (`PLATFORM_ADMIN`)** | Operador que exclusivamente crea, desactiva, reactiva socios y supervisa salud técnica. No accede a datos financieros. |
| **Socio (`Tenant` / `SOCIO_OWNER`)** | Empresa o miembro con su propio espacio aislado, marca blanca, dominio y 2 áreas de negocio. |
| **Colaborador (`SOCIO_COLLABORATOR`)** | Usuario operativo que trabaja dentro del espacio de un socio específico bajo permisos por módulo. |
| **Área de Negocio (`Area`)** | Cada una de las dos unidades operativas del socio: `COMUN` (comercializadora) o `PROPIO` (negocio independiente). |
| **Marca Blanca (`Branding`)** | Conjunto de nombre del panel, logotipos, ícono PWA, paleta de colores, tipografía y nombres visibles de áreas propios de un socio. |
| **Dominio Propio (`Custom Domain`)** | Dominio web propiedad del socio (ej. `panel.miempresa.com`) apuntado vía `CNAME` al servidor y asegurado con TLS bajo demanda. |
| **Suspensión (`SUSPENDIDO`)** | Estado reversible de un socio que bloquea sesiones, login y acceso de su equipo sin eliminar datos. |
| **Céntimos (`MoneyCents`)** | Representación entera de dinero (1 sol = 100 céntimos) que elimina errores de coma flotante. |
| **Basis Points (`bps`)** | Unidad de tasa porcentual en centésimas de punto porcentual (`200 bps = 2.00 %`). |
| **Control de Entrada** | Registro de abastecimiento de mercadería (individual o por lote) al contado o a crédito. |
| **Financiamiento** | Módulo que controla deudas derivadas de entradas a crédito y sus abonos parciales o totales. |
| **Entrega al Dueño (`Cash Handoff`)** | Registro auditado de traspaso de efectivo físico y/o saldo Yape acumulado al socio dueño. |
| **Cuenta Corriente** | Libro de control bancario manual con consolidación semanal y saldo acumulado histórico. |
| **Kárdex** | Historial cronológico de entradas, salidas y ajustes de inventario con valoración por costo promedio ponderado. |
| **PWA (Progressive Web App)** | Aplicación web instalable en Android, iOS y escritorio mediante `manifest.webmanifest` dinámico y Service Worker, con experiencia `standalone` y la marca propia de cada socio. |
| **Service Worker** | Script ejecutado por el navegador por origen (dominio del socio) que gestiona el caché del *App Shell*, la pantalla sin conexión y la política `Network-Only` para APIs financieras. |
| **RLS (Row Level Security)** | Mecanismo nativo de PostgreSQL que filtra automáticamente las filas por `socio_id` a nivel de motor de base de datos. |
| **SDD (Spec-Driven Development)** | Metodología donde toda implementación nace de especificaciones revisadas (`.specify/` y `specs/`) usando GitHub Spec Kit. |

---

## 2. Matriz de Trazabilidad Completa

Vincula cada grupo de requisitos con sus historias de usuario, casos de uso, reglas de negocio, módulo del monolito modular y especificación SDD objetivo.

| Requisitos Funcionales | Historias de Usuario | Casos de Uso | Reglas / RNF clave | Módulo del Monolito | Spec SDD |
|---|---|---|---|---|---|
| `RF-001` a `RF-009` | `HU-001` a `HU-005` | `CU-01`, `CU-02` | `RN-004`, `RNF-001`, `RNF-002`, `RNF-018` | `platform-admin` | `001-platform-socios-rls` |
| `RF-010` a `RF-016` | `HU-006` a `HU-008` | `CU-02` | `RNF-003`, `RNF-004`, `RNF-005` | `identity-access` | `002-identity-access` |
| `RF-017` a `RF-025`, `RF-065` a `RF-067` | `HU-009` a `HU-012` | `CU-03`, `CU-04` | `RNF-006`, `RNF-007`, `RNF-009`, `RNF-013`, `RNF-020`, `RNF-021`, `RNF-029` | `branding-domains` | `003-branding-domains-pwa` |
| `RF-026` a `RF-033` | `HU-013` a `HU-017` | `CU-09` | `RN-005` a `RN-013`, `RNF-011` | `areas-catalog` | `004-areas-catalog-currency` |
| `RF-034` a `RF-037` | `HU-018` a `HU-020` | `CU-08` | `RN-001`, `RN-007`, `RN-030`, `RNF-019`, `RNF-028` | `currency` | `004-areas-catalog-currency` |
| `RF-038` a `RF-050` | `HU-021` a `HU-028`, `HU-036` | `CU-05`, `CU-06`, `CU-07` | `RN-001` a `RN-003`, `RN-008` a `RN-028`, `RNF-010`, `RNF-011`, `RNF-018` | `commerce-common` | `005-commerce-common` |
| `RF-051` a `RF-057` | `HU-029` a `HU-031` | `CU-08` | `RN-005`, `RN-029`, `RNF-009` | `generic-business` | `006-generic-business-budgets` |
| `RF-058` a `RF-064` | `HU-032` a `HU-035` | `CU-08`, `CU-10` | `RN-004`, `RN-029`, `RN-030`, `RNF-008`, `RNF-009`, `RNF-014` | `budgets-analytics` | `006` y `007-consolidated-reports` |
| Infraestructura y Operación | — | — | `RNF-012`, `RNF-015` a `RNF-017`, `RNF-023` a `RNF-027` | `docker/` + `CI` | `000` y `008-vps-hardening-launch` |

---

## 3. Verificación de completitud de Fase 1

- [x] Visión, objetivos medibles, alcance In-Scope y Out-of-Scope documentados.
- [x] Separación estricta de actores (`PLATFORM_ADMIN`, `SOCIO_OWNER`, `SOCIO_COLLABORATOR`) y ciclo de suspensión/reactivación definido.
- [x] 67 Requisitos Funcionales priorizados con MoSCoW (incluyendo especificación completa de PWA multi-socio).
- [x] 29 Requisitos No Funcionales cuantitativos y verificables.
- [x] 9 Épicas y 36 Historias de Usuario con criterios *Given / When / Then*.
- [x] 10 Casos de Uso críticos con flujos, excepciones y diagramas de secuencia.
- [x] 30 Reglas de Negocio y formulación matemática exacta en céntimos enteros.
- [x] Glosario ubicuo y matriz de trazabilidad al 100 % hacia módulos y Specs SDD.
- [x] Criterios de calidad (ISO 25010 / IEEE 29148), Quality Gates, DoR y DoD definidos en [09-criterios-de-calidad.md](./09-criterios-de-calidad.md).
