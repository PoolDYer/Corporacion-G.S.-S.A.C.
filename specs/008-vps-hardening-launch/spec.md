# Spec 008 — Hardening VPS, Docker Producción, Caddy On-Demand TLS, Backups y Pruebas Integrales Fase 4

- **Sprint:** Sprint 7 (Cierre Fase 3 + Cierre Completo Fase 4)
- **Requisitos:** `RNF-006`, `RNF-007`, `RNF-010` a `RNF-017`, `RNF-026`, `RNF-027`
- **Métricas:** `MQ-01` a `MQ-18` (100 %)

## Criterios de aceptación
1. Empaquetado 100 % portable en `docker/`: `Dockerfile` multi-stage standalone, `docker-compose.prod.yml` (Caddy 2 + App + Postgres 17 + Scheduler + Backup Worker + Uptime Kuma), `Caddyfile` con On-Demand TLS y bloqueo externo a `/api/caddy/*`, y `backup/backup.sh` (`pg_dump` + `zstd` + cifrado + `rclone` retención 30 días).
2. Scheduler operativo (`src/jobs/scheduler.ts`) para sincronización diaria BCRP y script de carga (`scripts/load-test.mjs`) para 21+ usuarios distribuidos en 7 socios.
3. Suite integral final de Fase 4 ejecutada y en verde:
   - **Auditoría de Seguridad OWASP & RLS Completa (`tests/security/owasp-and-rls-audit.test.ts`):** recorre dinámicamente **todas** las tablas de `information_schema.tables` verificando `FORCE ROW LEVEL SECURITY`, `0` permisos de `platform_admin_db` en tablas de negocio, validación CSRF, Formula Injection, Magic Bytes y Caddy *fail-closed*.
   - **Ciclo End-to-End Multi-Socio Completo (`tests/e2e/full-multisocio-lifecycle.test.ts`):** ejecuta el flujo integral de 2 socios desde alta → marca blanca → catálogo → Negocio Común + Negocio Propio → presupuestos → consolidado → exportación → suspensión → reactivación.
   - **Benchmark de Concurrencia y Rendimiento (`tests/performance/benchmark-21-users.test.ts`):** 7 socios × 3 usuarios (21 actores concurrentes) midiendo P50/P95 reales.
   - **Verificación de Backup/Restore (`MQ-17`):** volcado y restauración verificada con integridad de conteos y políticas RLS.
