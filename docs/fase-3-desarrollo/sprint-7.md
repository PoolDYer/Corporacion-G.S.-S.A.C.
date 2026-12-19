# Fase 3 — Sprint 7: Empaquetado VPS, Hardening Final y Cierre de Desarrollo

- **Spec SDD:** [`specs/008-vps-hardening-launch/`](../../specs/008-vps-hardening-launch/spec.md)
- **Objetivo del Sprint:** Dejar la plataforma **100 % lista para despliegue en producción** en el VPS **Hostinger KVM 2 (São Paulo)** con contenedores endurecidos, Caddy 2 On-Demand TLS *fail-closed*, respaldos cifrados diarios (`pg_dump` + `rclone`), monitoreo Uptime Kuma, sincronización programada del BCRP y cierre de verificación integral.
- **Estado:** ✅ **Completado**

---

## Entregables construidos

### 1. Infraestructura de Producción (100 % Open Source)
- **`docker/Dockerfile`**: Build multi-etapa sobre `node:22-alpine` (`deps` → `builder` → `runner`) con usuario sin privilegios (`nextjs:nodejs`, UID 1001), salida `standalone` de Next.js 16 y `HEALTHCHECK` sobre `/api/health`.
- **`docker/docker-compose.prod.yml`**: Orquestación completa en red privada interna (`internal_net`) con 4 servicios:
  - `postgres` (`postgres:17-alpine`) con límites de memoria, `pg_isready` healthcheck y almacenamiento persistente en volumen local.
  - `app` (Next.js 16 standalone) conectado únicamente por red interna con pools separados (`DATABASE_URL` para `app_user` y `PLATFORM_ADMIN_DATABASE_URL` para `platform_admin_db`).
  - `caddy` (`caddy:2-alpine`) exponiendo únicamente puertos `80/443` hacia internet.
  - `uptime-kuma` (`louislam/uptime-kuma:1`) para vigilancia de disponibilidad 24/7.
- **`docker/Caddyfile`**:
  - Configuración `on_demand_tls` con validación *fail-closed* contra `http://app:3000/api/caddy/ask` (`interval 1m`, `burst 5`).
  - Bloqueo externo explícito (`@internalCaddy path /api/caddy/*` → `respond 404`) para impedir enumeración desde internet (`RNF-007`).
  - Cabeceras de seguridad HTTP: `Strict-Transport-Security` (1 año + `preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` y eliminación de cabecera `Server`.
  - Compresión automática `zstd` y `gzip` y preservación de `Host` / `X-Forwarded-Host`.
- **`docker/backup/backup.sh`**: Script de respaldo automático diario (`pg_dump --format=custom --compress=9`), retención local configurable (14 días) y replicación cifrada opcional vía `rclone` a almacenamiento externo (Backblaze B2 / Cloudflare R2).

### 2. Jobs y Herramientas de Operación
- **`src/jobs/scheduler.ts`**: Job CLI programable vía cron del VPS para sincronizar el tipo de cambio oficial del **BCRP** (`PD04637PD` / `PD04638PD`) a las `08:30 America/Lima`, con fallback seguro en fines de semana/feriados.
- **`scripts/load-test.mjs`**: Utilidad reproducible de prueba de carga HTTP para validar en staging/VPS los 21+ usuarios concurrentes sobre el stack Docker + Caddy en vivo.

---

## Inventario Final de la Plataforma (Sprints 1 a 7)

| Dimensión | Total implementado y verificado |
|---|---|
| **Módulos de negocio (Monolito Modular)** | **8** (`platform-admin`, `identity-access`, `branding-domains`, `areas-catalog`, `commerce-common`, `generic-business`, `budgets-analytics`, `currency`) + `shared-kernel` + `composition` |
| **Capas Clean Architecture** | 4 capas por módulo (`domain`, `application`, `infrastructure`, `interface`) con frontera estricta `public-api.ts` verificada por `dependency-cruiser` (**119 módulos, 331 dependencias, 0 violaciones**) |
| **Migraciones SQL (PostgreSQL 17)** | **4** (`001` núcleo/RLS/roles, `002` catálogo/BCRP, `003` Negocio Común, `004` Negocio Propio/Presupuestos/Google Sheets) — **29 tablas con `FORCE ROW LEVEL SECURITY`** |
| **Endpoints API + Rutas UI/PWA** | **29 rutas** compiladas en `next build` (22 rutas API + `/`, `/admin`, `/login`, `/dashboard`, `/offline`, `/suspendido`, `/manifest.webmanifest` + `/sw.js`) |
| **Especificaciones SDD (Spec Kit)** | **9** (`000` a `008`) alineadas a `.specify/memory/constitution.md` |

## Comandos para desplegar en VPS Hostinger KVM 2
1. Comprar el dominio principal y apuntar `A` (`@`, `*`, `admin`, `cname`) hacia la IP pública del VPS.
2. Clonar este repositorio en el VPS, copiar `.env.example` a `.env` con contraseñas fuertes generadas aleatoriamente.
3. Ejecutar:
   ```bash
   docker compose -f docker/docker-compose.prod.yml up -d --build
   docker compose -f docker/docker-compose.prod.yml exec app npm run db:migrate
   docker compose -f docker/docker-compose.prod.yml exec app npm run db:seed-admin
   ```
4. Registrar en `crontab` la ejecución diaria de `docker/backup/backup.sh` (`03:00`) y `scheduler.ts` (`08:30`).

## Trazabilidad a Pruebas
Ver evidencia completa de Fase 4 y tablero final `MQ-01` a `MQ-18` en [`docs/fase-4-pruebas/sprint-7.md`](../fase-4-pruebas/sprint-7.md).
