# 04 — Arquitectura Multi-Tenant y Seguridad (RLS)

## 1. Modelo Multi-Tenant elegido

Se adopta **Shared Database, Shared Schema con Aislamiento Fuerte por Row Level Security (RLS) y Roles Separados de PostgreSQL**.

### Comparativa de estrategias multi-tenant

| Estrategia | Pros | Contras | Decisión |
|---|---|---|---|
| Base de datos por socio | Aislamiento físico | Migraciones complejas, alto consumo RAM en VPS, difícil de respaldar a 50 socios | Descartado |
| Schema por socio | Separación lógica | Explosión de migraciones, pool de conexiones complejo | Descartado |
| **Tabla compartida + RLS forzado + roles separados** | **Un solo esquema, migración única, aislamiento garantizado por el motor PostgreSQL, mínimo consumo de RAM** | Exige disciplina de `SET LOCAL` + pruebas RLS en CI (automatizadas) | **Elegido** |

---

## 2. Defensa en profundidad: 3 capas de aislamiento

```mermaid
flowchart TB
    subgraph CAPA1["Capa 1: Borde HTTP y Middleware"]
        H["Resolución de Host → socio_id"]
        ST["Verificación de socio.estado = ACTIVO"]
        CS["Cookie HttpOnly verificada contra socio_id del Host"]
    end
    subgraph CAPA2["Capa 2: Aplicación - Clean Architecture"]
        PO["Puertos segregados: platform-admin sin puertos financieros"]
        UOW["PostgresSocioUnitOfWork exige SocioExecutionContext"]
        PL["ModulePermissionPolicy valida rol y módulo"]
    end
    subgraph CAPA3["Capa 3: Base de Datos - PostgreSQL 17"]
        R1["Rol app_user (NOBYPASSRLS)\nRLS FORZADO: socio_id = current_setting('app.socio_id')"]
        R2["Rol platform_admin_db\nSIN GRANT en tablas financieras"]
        R3["Rol migrator_user\nSolo usado en migraciones, nunca en runtime"]
    end

    CAPA1 --> CAPA2 --> CAPA3
```

---

## 3. Roles de PostgreSQL (Principio de Mínimo Privilegio)

La aplicación **nunca** se conecta en tiempo de ejecución como superusuario `postgres`. Se crean tres roles diferenciados:

| Rol PostgreSQL | Privilegios | Usado por |
|---|---|---|
| `migrator_user` | `CREATE`, `ALTER`, dueño de tablas | Exclusivamente script de migraciones (`npm run db:migrate`) |
| `app_user` (`NOBYPASSRLS`) | `SELECT/INSERT/UPDATE/DELETE` en tablas de negocio **sujeto a RLS forzado**; `SELECT` en `tipo_cambio` | Rutas del panel de cada socio (`withSocio`) |
| `platform_admin_db` | `SELECT/INSERT/UPDATE` solo sobre `platform_admin`, `socio`, `socio_evento`, `marca` (inicial), `dominio`, `area` (solo `INSERT` en alta), `usuario` (solo crear dueño / reset clave), `sesion` (solo `DELETE` en suspensión). **Cero privilegios sobre tablas financieras o de productos.** | Exclusivamente consola de `PLATFORM_ADMIN` y `/api/caddy/ask` |

### ¿Qué pasa si hay un bug en el código?
- **Caso A:** Un endpoint de `commerce-common` olvida filtrar `WHERE socio_id = ...`. Como `app_user` tiene `NOBYPASSRLS` y las tablas tienen `FORCE ROW LEVEL SECURITY`, PostgreSQL devuelve **0 filas** si `app.socio_id` no fue seteado o solo devuelve filas del socio activo en la transacción.
- **Caso B:** Un error en la consola del `PLATFORM_ADMIN` intenta leer `venta` o `producto`. PostgreSQL rechaza inmediatamente con `ERROR: permission denied for table venta`.

---

## 4. Diseño de Autenticación y Sesiones

- **Identificadores internos:** correos con formato `usuario@<slug-socio>` (no requieren buzón SMTP ni servicio externo).
- **Hashing de contraseñas:** `crypto.scrypt` (N=16384, r=8, p=1, keylen=64) con salt aleatorio de 16 bytes y comparación en tiempo constante (`crypto.timingSafeEqual`).
- **Sesiones revocables:**
  - Token aleatorio de 32 bytes (256 bits) en cookie `HttpOnly; SameSite=Lax; Secure; Path=/`.
  - En BD solo se guarda `SHA-256(token)` + `user_id` + `socio_id` + `expires_at` (8 horas).
  - La cookie del `PLATFORM_ADMIN` usa un nombre distinto (`gs_platform_session`) al de socios (`gs_socio_session`) para impedir confusión de sesiones.
- **Protección contra fuerza bruta:** tabla persistente `login_attempt` (ventana deslizante de 15 minutos, máximo 10 intentos fallidos por clave `socio_id:email` e IP).
- **Cambio obligatorio de contraseña:** cuentas creadas o restablecidas llevan `must_change_password = true`; cualquier ruta distinta a `/cambiar-clave` retorna HTTP 403.

---

## 5. Controles de seguridad OWASP aplicados

| Amenaza | Control diseñado |
|---|---|
| **Broken Access Control / Fuga Cross-Tenant** | RLS forzado + validación `Host ↔ session.socio_id` + tests automatizados cross-tenant en CI. |
| **Inyección SQL** | Consultas 100 % parametrizadas (`$1, $2...`) con `pg`; cero concatenación de strings SQL. |
| **CSRF** | Validación estricta de `Origin` frente a `Host` en toda petición de mutación + `SameSite=Lax`. |
| **XSS** | Escapado nativo de React, prohibición de `dangerouslySetInnerHTML` en datos de usuario, cabecera `Content-Security-Policy` restrictiva inyectada por Caddy, validación estricta de `HexColor` antes de inyectar variables CSS. |
| **Upload malicioso (logos / comprobantes)** | Validación por *magic bytes*, tamaño ≤ 5 MB, re-codificación obligatoria con `sharp` (elimina scripts embebidos en PNG/WebP/SVG), archivos servidos con `Content-Disposition` y `X-Content-Type-Options: nosniff`, nunca ejecutados ni servidos desde carpetas de otro socio. |
| **Formula Injection (Excel / Sheets)** | Prefijo de escape seguro para celdas de texto que inicien con `=`, `+`, `-`, `@`, `\t` o `\r`. |
| **Abuso de Let's Encrypt** | Endpoint `/api/caddy/ask` accesible solo en red privada Docker y política *fail-closed* (solo responde `200` para dominios verificados de socios activos). |
| **Fuga de secretos** | Ningún `.env` en Git; variables inyectadas en el VPS con permisos `0600`; tokens OAuth de Google Sheets cifrados con `AES-256-GCM`. |
