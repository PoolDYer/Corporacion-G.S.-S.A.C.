# Constitución del Proyecto — Corporación G.S. S.A.C. (Plataforma Multi-Socio)

**Versión:** 1.0.0  
**Fecha de ratificación:** 2026-12-19  
**Alcance:** Toda especificación (`specs/`), arquitectura, migración SQL, prueba y código fuente de este repositorio.

---

## Principios Fundamentales (Innegociables)

### I. Monolito Modular con Fronteras Verificadas
- El sistema se estructura en **8 módulos de dominio** (`platform-admin`, `identity-access`, `branding-domains`, `areas-catalog`, `commerce-common`, `generic-business`, `budgets-analytics`, `currency`) más `src/shared-kernel/` y `src/composition/`.
- Ningún módulo puede importar archivos internos (`domain/`, `application/`, `infrastructure/`, `interface/`) de otro módulo; toda interacción síncrona ocurre únicamente a través de `public-api.ts` y la asíncrona mediante `EventBus`.
- `npm run arch:check` (`dependency-cruiser`) debe pasar con **0 violaciones** en cada commit y CI.

### II. Clean Architecture y Principios SOLID
- Cada módulo se divide estrictamente en 4 capas: `domain/` → `application/` → `infrastructure/` y `interface/`.
- La capa `domain/` posee **cero dependencias externas** (prohibido importar `next/*`, `pg`, `react`, `zod`, `fs`, `fetch` o `process.env`).
- Se aplican los principios **SOLID** y patrones explícitos (`Value Object`, `Repository + Unit of Work`, `Strategy`, `Factory`, `Domain Events`, `Chain of Responsibility`, `Policy/Specification`, `Result<T, E>`, `ACL`).

### III. Aislamiento Multi-Tenant Absoluto (RLS Real) y Privacidad Total
- Toda tabla de negocio lleva `socio_id uuid NOT NULL` y `FORCE ROW LEVEL SECURITY` en PostgreSQL 17.
- La aplicación opera en runtime con dos roles separados:
  - `app_user` (`NOBYPASSRLS`): requiere `SET LOCAL app.socio_id` dentro de `PostgresSocioUnitOfWork`.
  - `platform_admin_db`: **cero permisos SQL** sobre tablas financieras, productos, stock, ventas, gastos, caja o presupuestos.
- **No existen** totales del grupo, rankings, comparativos ni gastos compartidos dentro del sistema.
- Al suspender un socio se revocan atómicamente todas las sesiones del socio y sus colaboradores conservando sus datos intactos.

### IV. Precisión Financiera y Reglas de Negocio
- Todo importe monetario se almacena y opera en **enteros de céntimos (`MoneyCents` / `bigint`)**; prohibido acumular o calcular dinero en coma flotante (`float`).
- Zona horaria oficial: `America/Lima`. Semana calendario: lunes a domingo.
- Multi-moneda **PEN (base) / USD** con tipo de cambio BCRP congelado al momento del registro.
- Catálogos de productos **vacíos al inicio** en ambas áreas. En Negocio Común, `proveedor_defecto = 'CORP. G.S. S.A.'` e `interes_credito_bps = 200 (2 %)` son valores iniciales **editables independientemente por socio**.
- **Prohibido modificar** o usar datos de la carpeta o base de datos externa `TRIUNFO ENSIDER GROUP`.

### V. Marca Blanca Accesible y PWA Segura
- La personalización visual (logo, colores, nombre, tipografía, nombres de áreas, dominio propio) se aplica vía variables CSS y `WcagContrastPolicy` (**contraste ≥ 4.5:1** en texto normal).
- La **PWA multi-socio** es requisito obligatorio (`manifest.ts` dinámico por `Host`, íconos `180/192/512/maskable`, Service Worker con política **`Network-Only`** en `/api/*` y purga de caché al cerrar sesión o suspender socio).

### VI. Software 100 % Gratuito y Portabilidad VPS
- Todo el stack de runtime, CI/CD, proxy TLS (Caddy), monitoreo (Uptime Kuma) y respaldos (`pg_dump` + `rclone`) debe ser open source o plan gratuito sin restricciones comerciales.
- Despliegue portable 100 % vía `Docker Compose` para VPS Linux (Hostinger KVM 2).

### VII. Calidad Verificable, SCRUM + SDD y Commits Atómicos
- Ningún incremento pasa sin cumplir los **5 Quality Gates** y las **18 métricas (`MQ-01` a `MQ-18`)** documentadas en `docs/fase-1-analisis-requisitos/09-criterios-de-calidad.md`.
- Cobertura de pruebas en `domain/` y `shared-kernel/`: **≥ 90 %**. Defectos `P0` y `P1` permitidos: **0**.
- Todo Sprint se documenta en `docs/fase-3-desarrollo/sprint-N.md` y `docs/fase-4-pruebas/sprint-N.md` con evidencia real.
- Se realizan **commits atómicos por documento y por unidad lógica**.

---

## Gobernanza
Cualquier enmienda a esta Constitución requiere un ADR en `docs/fase-2-diseno-sistema/08-metodologia-sdd-spec-kit-y-adrs.md`, actualización de versión semántica y verificación en CI.
