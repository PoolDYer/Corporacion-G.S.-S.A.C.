# 06 — Diseño de Marca Blanca, PWA y Dominios Propios

## 1. Arquitectura de Marca Blanca (White-Label Engine)

La personalización es **estrictamente visual y nominal** (identidad, colores, logos, tipografía, nombres de áreas y dominio). La estructura funcional, los módulos y las fórmulas permanecen unificados en un solo sistema.

```mermaid
flowchart LR
    REQ["Petición entrante\nHost: panel.miempresa.com"] --> RES["HostTenantResolver\n(Caché LRU en memoria)"]
    RES -->|"Miss"| DB[("PostgreSQL: dominio + socio + marca")]
    DB --> RES
    RES -->|"socio.estado = SUSPENDIDO"| SUSP["Vista Servicio Suspendido"]
    RES -->|"socio.estado = ACTIVO"| SSR["RootLayout SSR\nInyecta CSS Custom Properties"]
    SSR --> UI["Panel + Login + PWA + Reportes con marca del socio"]
```

### 1.1 Sistema de tokens CSS dinámicos
En el `RootLayout` de servidor (`src/app/layout.tsx`) se inyecta un bloque `<style>` validado con los tokens del socio antes del primer pintado (evitando *flash* de colores ajenos):

```css
:root[data-theme="light"] {
  --brand-primary: #1d4ed8;
  --brand-primary-hover: #1e40af;
  --brand-on-primary: #ffffff;
  --brand-secondary: #0f172a;
  --brand-accent: #0ea5e9;
  --surface-bg: #f8fafc;
  --surface-card: #ffffff;
  --text-ink: #0f172a;
  --text-muted: #475569;
  --border-line: #e2e8f0;
  --font-brand: "Inter", system-ui, sans-serif;
}
```

- Todos los componentes React y gráficos (Recharts) consumen exclusivamente estas variables CSS (`var(--brand-primary)`, etc.).
- El color `--brand-on-primary` (blanco o tinta oscura) y el hover se derivan automáticamente y se validan con `WcagContrastPolicy`.

### 1.2 Validación de contraste WCAG AA (`WcagContrastPolicy`)
Antes de guardar una paleta, el dominio calcula la luminancia relativa $L$ y el ratio de contraste:
$$\text{Ratio} = \frac{L_{\max} + 0.05}{L_{\min} + 0.05}$$
- Texto normal sobre fondo: requiere **Ratio ≥ 4.5:1**.
- Texto grande / botones / íconos activos: requiere **Ratio ≥ 3.0:1**.
- Se incluyen **6–8 plantillas predefinidas certificadas** (Corporativo Azul, Esmeralda, Terracota/Naranja, Grafito Oscuro, Índigo, Vino) como punto de partida rápido.

### 1.3 Gestión segura de logotipos e íconos
- Al subir un logo o ícono PWA:
  1. Validación por *magic bytes* (PNG, JPEG, WebP).
  2. Procesamiento con `sharp`: redimensiona a tamaños estándar (header logo, login logo, PWA `192×192`, `512×512`, `180×180` Apple Touch), elimina EXIF/metadatos y guarda en `/data/uploads/<socio_id>/branding/`.
  3. Se sirve mediante ruta controlada con caché HTTP `Cache-Control: public, max-age=31536000, immutable` usando hash en el nombre de archivo.

### 1.4 PWA Dinámica por Socio
El archivo `src/app/manifest.ts` lee el encabezado `Host` de la solicitud, resuelve la `marca` del socio y devuelve dinámicamente:
- `name` y `short_name`: `marca.nombre_panel`
- `theme_color` y `background_color`: `marca.color_primario` y color de fondo del modo elegido
- `icons`: rutas hacia los íconos generados para ese socio

Así cada socio y sus colaboradores instalan la aplicación en Android/iOS/PC viendo únicamente su propia marca.

---

## 2. Arquitectura de Subdominios y Dominios Propios

### 2.1 Subdominios gratuitos (`*.dominio-principal.com`)
- Un único registro DNS comodín (`A` para `*.dominio-principal.com` → IP del VPS) en Cloudflare DNS (gratuito).
- Al crear un socio con slug `alfa`, su URL `https://alfa.dominio-principal.com` queda operativa de inmediato sin tocar el servidor.

### 2.2 Dominios propios (`panel.empresadelsocio.com`) con Caddy On-Demand TLS
Caddy gestiona automáticamente la emisión y renovación de certificados Let's Encrypt **en tiempo real**, protegido por un endpoint de autorización (`ask`):

```caddyfile
{
    email admin@dominio-principal.com

    on_demand_tls {
        ask http://app:3000/api/caddy/ask
        interval 1m
        burst 5
    }
}

https:// {
    tls {
        on_demand
    }

    encode zstd gzip

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
    }

    reverse_proxy app:3000 {
        header_up Host {host}
        header_up X-Real-IP {remote_host}
    }
}
```

### 2.3 Flujo del endpoint interno `/api/caddy/ask`
1. Solo accesible dentro de la red interna Docker (`http://app:3000/api/caddy/ask`); Caddy nunca enruta tráfico público externo hacia `/api/caddy/*`.
2. Recibe `?domain=<host>`, normaliza a minúsculas y valida formato RFC 1123.
3. Consulta PostgreSQL (con `platform_admin_db`):
   - ¿Es la consola principal (`admin.<dominio-principal>`)? → `200 OK`.
   - ¿Existe `dominio.host = $domain` con `verificado = true` (o subdominio registrado) perteneciente a un socio existente? → `200 OK` (nota: si el socio está `SUSPENDIDO`, se mantiene TLS para poder mostrar la pantalla HTTPS de servicio suspendido sin error de certificado).
   - En cualquier otro caso o error de BD (*fail-closed*) → `404 Not Found`.
4. Los certificados generados se persisten en el volumen Docker `caddy_data:/data` para sobrevivir reinicios sin agotar los límites de Let's Encrypt.
