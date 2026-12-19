# 08 — Metodología SDD con Spec Kit y Registro de Decisiones (ADRs)

## 1. Spec-Driven Development (SDD) con GitHub Spec Kit

Para asegurar que la implementación escale con disciplina y sin deriva arquitectónica, todo cambio de código se gobierna mediante **GitHub Spec Kit** (`specify-cli` instalado vía `uv`).

### Flujo de trabajo obligatorio por Spec

```mermaid
flowchart LR
    INIT["specify init --here"] --> CONST["/speckit.constitution\n.specify/memory/constitution.md"]
    CONST --> SPEC["/speckit.specify\nspecs/NNN/spec.md"]
    SPEC --> CLAR["/speckit.clarify\nResolver casos borde"]
    CLAR --> PLAN["/speckit.plan\nplan.md + data-model + contracts"]
    PLAN --> TASKS["/speckit.tasks\ntasks.md por capa Clean Arch"]
    TASKS --> ANAL["/speckit.analyze y checklist\nAuditoría vs Constitución"]
    ANAL --> IMPL["/speckit.implement\nCódigo + Tests + arch:check"]
    IMPL --> PR["Commit y Push a GitHub"]
```

### Principios innegociables de la Constitución (`.specify/memory/constitution.md`)
1. **Monolito Modular + Clean Architecture + SOLID:** ninguna capa interna importa capas externas ni módulos internos ajenos (`dependency-cruiser` en verde obligatorio).
2. **Aislamiento RLS real:** toda tabla de negocio exige `socio_id` + `FORCE ROW LEVEL SECURITY` con `app_user` (`NOBYPASSRLS`); `platform_admin_db` tiene cero acceso a tablas financieras.
3. **Precisión financiera:** `MoneyCents` (`bigint` en céntimos), `America/Lima`, semana lunes–domingo, tipo de cambio congelado.
4. **Independencia total:** catálogo vacío inicial, parámetros (`CORP. G.S. S.A.`, `2 %`) editables por socio, prohibido tocar `TRIUNFO ENSIDER GROUP` o sus datos.
5. **Calidad verificable:** ningún incremento se da por cerrado sin pruebas unitarias de dominio, pruebas RLS contra PostgreSQL real y compilación sin errores.
6. **Software 100 % gratuito:** prohibido introducir servicios SaaS pagos en runtime o CI.

### Roadmap ordenado de Especificaciones (`specs/`)

| Spec | Módulos objetivo | Requisitos cubiertos | Dependencias |
|---|---|---|---|
| `000-bootstrap-constitution` | `shared-kernel`, CI, Docker | `RNF-023` a `RNF-028` | Ninguna |
| `001-platform-socios-rls` | `platform-admin` | `RF-001` a `RF-009`, `RNF-001`, `RNF-002` | `000` |
| `002-identity-access` | `identity-access` | `RF-010` a `RF-016`, `RNF-003` a `RNF-005` | `001` |
| `003-branding-domains-pwa` | `branding-domains` | `RF-017` a `RF-025`, `RNF-006`, `RNF-007`, `RNF-013`, `RNF-020` a `RNF-022` | `001`, `002` |
| `004-areas-catalog-currency` | `areas-catalog`, `currency` | `RF-026` a `RF-037`, `RNF-019` | `002`, `003` |
| `005-commerce-common` | `commerce-common` | `RF-038` a `RF-050`, `RNF-010`, `RNF-011`, `RNF-018` | `004` |
| `006-generic-business-budgets` | `generic-business`, `budgets-analytics` | `RF-051` a `RF-059` | `004` |
| `007-consolidated-reports` | `budgets-analytics` | `RF-060` a `RF-064`, `RNF-008`, `RNF-009` | `005`, `006` |
| `008-vps-hardening-launch` | Infraestructura VPS | `RNF-012`, `RNF-015` a `RNF-017` | `007` |

---

## 2. Registro de Decisiones Arquitectónicas (ADRs)

| ID | Decisión | Alternativas descartadas | Justificación clave |
|---|---|---|---|
| **ADR-001** | **Monolito Modular + Clean Architecture** en Next.js 16 + TypeScript. | Microservicios; monolito clásico acoplado. | Transacciones ACID simples, bajo costo en un VPS y fronteras verificables que permiten escalar o extraer módulos a futuro. |
| **ADR-002** | **PostgreSQL 17 autoalojado con RLS forzado** y roles separados (`app_user`, `platform_admin_db`, `migrator_user`). | Supabase Free (pausa a los 7 días); BD por socio. | Cero límites artificiales, aislamiento en motor de BD incluso ante errores de código y privacidad absoluta frente al Admin. |
| **ADR-003** | **SQL directo parametrizado (`pg`)** con migraciones versionadas y `PGlite` para pruebas unitarias rápidas. | ORM pesado (Prisma/TypeORM). | Control exacto sobre `SET LOCAL`, `SELECT ... FOR UPDATE`, `pg_advisory_xact_lock`, consultas agregadas en céntimos y rendimiento predecible. |
| **ADR-004** | **Autenticación propia (`scrypt` + sesiones revocables + correos internos `@slug`)**. | Auth0/Clerk (pagos); Better Auth + SMTP externo. | Cero dependencias externas, revocación instantánea en suspensión de socio y sin necesidad de servidor de correos. |
| **ADR-005** | **Caddy 2 con On-Demand TLS (`/api/caddy/ask`)** para subdominios y dominios propios. | Nginx + Certbot manual; Cloudflare for SaaS. | Emisión y renovación HTTPS automática para dominios de socios sin reinicios ni costos adicionales. |
| **ADR-006** | **Aritmética financiera en céntimos enteros (`bigint`) y moneda base PEN con tipo de cambio congelado**. | `float`/`double`; conversión dinámica sobre históricos. | Precisión contable exacta sin errores de redondeo y reportes históricos inmutables ante fluctuaciones del dólar. |
| **ADR-007** | **Parámetros independientes por socio (`proveedor_defecto`, `interes_credito_bps`) y catálogo vacío inicial**. | Catálogo compartido o precargado; parámetros globales fijos. | Cada socio crea sus propios productos y ajusta sus condiciones comerciales sin afectar a ningún otro socio. |
| **ADR-008** | **Bloqueos `pg_advisory_xact_lock` por `area_id`** en lugar de tabla lock global. | Fila única global de bloqueo. | Impide sobregiros concurrentes dentro de un negocio sin frenar a los demás socios. |
| **ADR-009** | **VPS Hostinger KVM 2 (São Paulo) + Docker Compose + `rclone` backups**. | Vercel Hobby (no comercial); AWS/GCP (costosos); Contabo (soporte débil). | Mejor equilibrio entre costo (~US$ 9/mes), latencia desde Perú, soporte 24/7 en español y portabilidad total. |
| **ADR-010** | **Desarrollo guiado por SDD (GitHub Spec Kit) y `dependency-cruiser` en CI**. | Desarrollo ad-hoc sin especificaciones. | Mantiene alineados requisitos, arquitectura, pruebas y código a medida que crece el número de socios y funcionalidades. |
