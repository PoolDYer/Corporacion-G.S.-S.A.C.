# 07 — Arquitectura de Despliegue VPS y Operaciones

## 1. Infraestructura seleccionada (Costo mínimo, 100 % open source)

| Componente | Elección | Justificación |
|---|---|---|
| **VPS** | **Hostinger KVM 2 — Data Center São Paulo** (2 vCPU, 8 GB RAM, 100 GB NVMe, 8 TB tráfico) | Baja latencia hacia Perú, soporte 24/7 en español, backup semanal incluido, sobrado para 7–50 socios (~US$ 8.99/mes en plan 24 meses). |
| **DNS** | **Cloudflare DNS** (Plan Free) | Registro comodín `*.dominio`, propagación rápida, sin costo. |
| **Proxy / TLS** | **Caddy 2** | HTTPS automático + On-Demand TLS para dominios propios sin Nginx + Certbot manuales. |
| **Runtime** | **Docker + Docker Compose** | Empaquetado reproducible y 100 % portable a cualquier otro VPS en caso de migración. |
| **Base de datos** | **PostgreSQL 17 Alpine** | Motor relacional robusto con RLS nativo, cero límites de filas ni pausas por inactividad. |
| **Respaldos externos** | **`pg_dump` + `rclone`** → **Cloudflare R2** (10 GB gratis) o Google Drive | Copias cifradas fuera del VPS cada noche (retención 30 días). |
| **Monitoreo** | **Uptime Kuma** | Supervisión cada 60 s con alertas por Telegram/correo, autoalojado y gratuito. |
| **CI/CD** | **GitHub Actions + GHCR** | Pruebas, verificación `dependency-cruiser`, build de imagen Docker y despliegue SSH automatizado (plan gratis). |

---

## 2. Topología de servicios en el VPS

![Topología de Despliegue VPS — Hostinger KVM 2](../diagramas/arquitectura-despliegue-vps.svg)

> Explorar versión interactiva (claro/oscuro): [`arquitectura-despliegue-vps.html`](../diagramas/arquitectura-despliegue-vps.html)

```mermaid
flowchart LR
    subgraph INTERNET["Internet"]
        S["Socios y Colaboradores\n*.dominio.com y dominios propios"]
        PA["PLATFORM_ADMIN\nadmin.dominio.com"]
        BCRP["API Pública BCRP"]
        R2["Cloudflare R2 / Google Drive\nBackups externos 30 días"]
    end

    subgraph VPS["Hostinger KVM 2 - São Paulo - Ubuntu + UFW 80/443/SSH"]
        subgraph NET_PUB["Red Docker: edge"]
            CADDY["caddy:2\nPuertos 80 y 443\nOn-Demand TLS"]
        end
        subgraph NET_INT["Red Docker privada: internal (sin exposición pública)"]
            APP["app: Next.js 16\nPuerto interno 3000"]
            PG[("postgres:17\nVolumen pg_data")]
            CRON["scheduler\nCron BCRP + recurrentes"]
            BK["backup-worker\npg_dump + rclone 03:00 Lima"]
            KUMA["uptime-kuma\nMonitoreo + alertas Telegram"]
            UPLOADS[("Volumen uploads\nlogos y comprobantes")]
        end
    end

    S & PA -->|"HTTPS 443"| CADDY
    CADDY -->|"HTTP interno"| APP
    APP --> PG
    APP --> UPLOADS
    CRON --> BCRP
    CRON --> PG
    BK --> PG
    BK --> UPLOADS
    BK -->|"rclone cifrado"| R2
    KUMA --> CADDY
```

---

## 3. Orquestación Docker Compose (esquema base)

```yaml
services:
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports: ["80:80", "443:443", "443:443/udp"]
    volumes:
      - ./docker/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    networks: [edge, internal]

  app:
    image: ghcr.io/pooldyer/corporacion-gs-sac:latest
    restart: unless-stopped
    env_file: .env.production
    volumes:
      - uploads_data:/data/uploads
    depends_on:
      postgres:
        condition: service_healthy
    networks: [internal]

  postgres:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: corporacion_gs
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_SUPER_PASSWORD}
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d corporacion_gs"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks: [internal]

  scheduler:
    image: ghcr.io/pooldyer/corporacion-gs-sac:latest
    command: ["node", "dist/jobs/scheduler.js"]
    restart: unless-stopped
    env_file: .env.production
    depends_on: [postgres]
    networks: [internal]

  backup:
    build: ./docker/backup
    restart: unless-stopped
    env_file: .env.backup
    volumes:
      - uploads_data:/data/uploads:ro
    depends_on: [postgres]
    networks: [internal]

  uptime-kuma:
    image: louislam/uptime-kuma:1
    restart: unless-stopped
    volumes:
      - kuma_data:/app/data
    networks: [internal]
```

*Nota de seguridad:* `postgres`, `app`, `scheduler`, `backup` y `uptime-kuma` **no exponen puertos al exterior**; únicamente `caddy` escucha en `80/443`. El firewall `UFW` del VPS bloquea todo excepto `80`, `443` y `SSH` (autenticación solo por llave pública, `PasswordAuthentication no`).

---

## 4. Pipeline CI/CD (GitHub Actions)

```mermaid
flowchart LR
    PR["Push / PR a main"] --> J1["1. Lint + Typecheck + arch:check\n(dependency-cruiser)"]
    J1 --> J2["2. Tests Unitarios de Dominio\n(céntimos, fórmulas, policies)"]
    J2 --> J3["3. Tests Integración y RLS\n(PostgreSQL 17 real en CI)"]
    J3 --> J4["4. Build Next.js + Docker Image\n→ push a GHCR"]
    J4 --> J5["5. Deploy al VPS vía SSH\ndb:migrate + docker compose up -d"]
```

---

## 5. Estrategia de Backups y Runbook de Recuperación (RTO ≤ 60 min)

1. **Backup diario (03:00 `America/Lima`):**
   - `pg_dump --format=custom --no-owner` comprimido con `zstd`.
   - Empaquetado incremental del volumen `/data/uploads`.
   - Cifrado simétrico antes de subir vía `rclone` a Cloudflare R2 / Google Drive.
   - Retención automática: 30 backups diarios + 6 mensuales.
2. **Prueba mensual de restauración:** levantar un contenedor PostgreSQL efímero, restaurar con `pg_restore`, validar conteo de socios/tablas y verificar políticas RLS.
3. **Runbook ante fallo total del VPS:**
   1. Aprovisionar nuevo VPS Ubuntu + Docker (10 min).
   2. Clonar repo + restaurar `.env.production` desde gestor de contraseñas (5 min).
   3. Descargar último backup vía `rclone` y ejecutar `pg_restore` + descomprimir `uploads` (15 min).
   4. Ejecutar `docker compose up -d` y actualizar el registro `A` en Cloudflare DNS hacia la nueva IP (10 min).
   5. Verificar login, subdominios y dominios propios (5 min).
