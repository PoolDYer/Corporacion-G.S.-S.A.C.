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

### 1.4 Arquitectura de PWA Dinámica por Socio

Cada subdominio (`socio.dominio.com`) y dominio propio (`panel.miempresa.com`) es un **origen web independiente** para el navegador, lo que permite que cada socio instale su propia Aplicación Web Progresiva aislada con nombre, ícono, colores y Service Worker propios.

```mermaid
flowchart LR
    NAV["Navegador Móvil / PC\nAndroid · iOS · Desktop"] -->|"GET /manifest.webmanifest"| MAN["src/app/manifest.ts\nResuelve Host → marca"]
    NAV -->|"Registra /sw.js"| SW["Service Worker por Origen"]
    SW -->|"Assets estáticos / íconos"| CACHE[("Cache Storage\nApp Shell")]
    SW -->|"/api/* y rutas autenticadas\nNetwork-Only"| NET["Servidor Next.js\nDatos en tiempo real"]
    SW -->|"Sin red"| OFF["Pantalla Offline\nSin operaciones parciales"]
```

1. **Manifiesto dinámico (`src/app/manifest.ts`):**
   - Lee el encabezado `Host` y entrega en JSON: `name` y `short_name` (`marca.nombre_panel`), `start_url: "/dashboard"`, `scope: "/"`, `display: "standalone"`, `theme_color: marca.color_primario`, `background_color` (según modo claro/oscuro) e `icons` (`192×192`, `512×512` `purpose: "any"`, `512×512` `purpose: "maskable"`).
2. **Compatibilidad iOS (Safari):**
   - El `RootLayout` SSR inyecta `<link rel="apple-touch-icon" href="/api/branding/icon-180.png">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-title" content="...">` y `theme-color` dinámico.
3. **Estrategia de caché segura del Service Worker (`/sw.js`):**
   - **Activos inmutables (`/_next/static/*`, fuentes, íconos de marca con hash):** estrategia `Cache-First` con invalidación automática por versión de despliegue.
   - **Endpoints de negocio (`/api/*`, Server Actions, páginas financieras):** estrategia estricta **`Network-Only`** (nunca se almacenan saldos, ventas ni stock en `Cache Storage` o `IndexedDB`), evitando datos obsoletos o filtraciones en celulares compartidos.
   - **Modo sin conexión:** ante fallo de red en navegación, responde con una pantalla ligera `/offline` con la marca del socio indicando reconectar antes de registrar movimientos.
   - **Cierre de sesión y suspensión:** al ejecutar logout o recibir `403 SUSPENDIDO`, el cliente envía un mensaje al Service Worker para purgar cachés dinámicos y refrescar el estado.
   - **Actualización transparente:** cuando se despliega una nueva versión, el nuevo Service Worker avisa con un banner discreto ("Nueva versión disponible — Actualizar").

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
