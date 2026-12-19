# 04 — Requisitos No Funcionales

Todos los requisitos no funcionales (`RNF-XXX`) se definen con criterios cuantitativos y verificables para guiar las decisiones de arquitectura de la Fase 2 y la estrategia de pruebas.

---

## 1. Seguridad y aislamiento multi-tenant

| ID | Atributo | Requisito verificable |
|---|---|---|
| **RNF-001** | Aislamiento en BD | Todas las tablas de negocio deben tener `socio_id NOT NULL` y **Row Level Security (RLS)** habilitado con `FORCE ROW LEVEL SECURITY`, accedido exclusivamente por un rol PostgreSQL (`app_user`) sin privilegio `BYPASSRLS`. |
| **RNF-002** | Separación del Admin | La consola del `PLATFORM_ADMIN` debe conectarse mediante un rol de BD dedicado (`platform_admin_db`) sin permiso `SELECT/INSERT/UPDATE/DELETE` sobre ninguna tabla de productos, ventas, entradas, caja, presupuestos o movimientos financieros. |
| **RNF-003** | Protección de credenciales | Las contraseñas deben almacenarse exclusivamente mediante `scrypt` con salt criptográfico único por usuario; longitud mínima de 12 caracteres para contraseñas temporales y 8 para definitivas. |
| **RNF-004** | Sesiones seguras | Tokens aleatorios de ≥ 256 bits almacenados solo como hash SHA-256 en servidor; cookies `HttpOnly`, `SameSite=Lax`, `Secure` en producción; expiración de 8 horas y revocación inmediata en suspensión o cierre de sesión. |
| **RNF-005** | Protección contra fuerza bruta y CSRF | Límite persistente de 10 intentos fallidos de login en 15 minutos por cuenta/IP; verificación estricta del encabezado `Origin`/`Host` en toda mutación HTTP (`POST/PUT/PATCH/DELETE`). |
| **RNF-006** | Cifrado en tránsito | Todo el tráfico público (subdominios y dominios propios) debe servirse exclusivamente sobre HTTPS (TLS 1.2 / 1.3) gestionado automáticamente por Caddy + Let's Encrypt; redirección automática de HTTP a HTTPS. |
| **RNF-007** | Prevención de abuso TLS | El endpoint `/api/caddy/ask` solo debe ser accesible desde la red interna Docker (nunca expuesto públicamente en Internet) y aplicar política *fail-closed* (ante fallo de BD retorna HTTP 500/404, nunca 200). |
| **RNF-008** | Cifrado de tokens externos | Si un socio conecta Google Sheets, su `refresh_token` debe cifrarse en reposo con `AES-256-GCM` y nunca enviarse al navegador. |
| **RNF-009** | Sanitización de archivos y fórmulas | Los logos y comprobantes subidos deben validarse por *magic bytes*, limitarse a ≤ 5 MB, re-codificarse con `sharp` para eliminar metadatos/payloads; las exportaciones Excel/Sheets deben escapar textos que inicien con `=`, `+`, `-`, `@` para evitar *CSV/Formula Injection*. |

---

## 2. Rendimiento y escalabilidad

| ID | Atributo | Requisito verificable |
|---|---|---|
| **RNF-010** | Tiempo de respuesta | Percentil 95 (`P95`) ≤ 350 ms para consultas de listados/dashboards y ≤ 500 ms para transacciones de escritura (ventas, entradas, caja) con 21 usuarios concurrentes. |
| **RNF-011** | Concurrencia aislada | Las escrituras críticas (ventas y entregas de caja) deben serializarse mediante `pg_advisory_xact_lock` **por `area_id`** y bloqueo `SELECT ... FOR UPDATE` por fila de producto, de modo que dos socios operando simultáneamente nunca se bloqueen entre sí. |
| **RNF-012** | Escalabilidad horizontal de socios | El sistema debe escalar de 7 a ≥ 50 socios (~150 usuarios) dentro del VPS Hostinger KVM 2 (2 vCPU, 8 GB RAM) sin cambios en el código ni re-despliegues por socio nuevo. |
| **RNF-013** | Caché de marca blanca | La resolución de `Host → Socio + Marca` debe cachearse en memoria con invalidación inmediata al guardar cambios de apariencia o suspender un socio, evitando consultas innecesarias en cada vista. |
| **RNF-014** | Paginación y volumen | Los listados operativos deben soportar paginación (hasta 200 registros por vista) mientras los totales y reportes se calculan íntegramente en PostgreSQL mediante índices compuestos por `(socio_id, area_id, fecha)`. |

---

## 3. Disponibilidad, resiliencia y recuperación

| ID | Atributo | Requisito verificable |
|---|---|---|
| **RNF-015** | Disponibilidad objetivo | Uptime mensual objetivo ≥ 99.5 % (monitoreado cada 60 s por Uptime Kuma con alertas inmediatas por Telegram/correo). |
| **RNF-016** | Copias de seguridad (RPO) | Respaldo automático diario (`pg_dump` comprimido + volumen de archivos) sincronizado vía `rclone` hacia almacenamiento externo gratuito (Cloudflare R2 o Google Drive), con retención mínima de 30 días (**RPO ≤ 24 h**). |
| **RNF-017** | Recuperación ante desastres (RTO) | Procedimiento documentado y probado de restauración completa en un VPS limpio en **RTO ≤ 60 minutos** gracias al empaquetado 100 % Docker Compose. |
| **RNF-018** | Integridad de datos | Toda operación compuesta (alta de socio, venta multi-producto, entrada con crédito, entrega de caja, suspensión) debe ser atómica (`BEGIN/COMMIT/ROLLBACK`), con clave de idempotencia ante reintentos de red. |
| **RNF-019** | Tolerancia a fallos externos | Si la API del BCRP no responde temporalmente, el sistema debe continuar operando usando el último tipo de cambio hábil registrado y permitir ajuste manual justificado. |

---

## 4. Usabilidad, accesibilidad y diseño visual

| ID | Atributo | Requisito verificable |
|---|---|---|
| **RNF-020** | Contraste WCAG AA | El editor de marca debe garantizar una relación de contraste ≥ 4.5:1 para texto normal y ≥ 3:1 para elementos grandes/botones, evitando paneles ilegibles. |
| **RNF-021** | Diseño responsivo y PWA | Todas las pantallas operativas (ventas, gastos, caja, inventario, dashboard) deben ser 100 % utilizables en pantallas móviles (≥ 360 px) y escritorio (≥ 1280 px), cumpliendo criterios de **instalabilidad PWA** en Android, iOS y escritorio en modo `standalone` con la marca de cada socio. |
| **RNF-022** | Legibilidad y ergonomía | Tipografía clara y legible (tamaño base ≥ 16 px en cuerpo y controles táctiles ≥ 44 px), idioma **español (Perú)** en toda la interfaz, formato monetario `S/ #,##0.00` y `US$ #,##0.00`. |

---

## 5. Mantenibilidad, arquitectura y portabilidad

| ID | Atributo | Requisito verificable |
|---|---|---|
| **RNF-023** | Gobernanza arquitectónica | Fronteras del Monolito Modular y Regla de Dependencia de Clean Architecture verificadas automáticamente en cada commit mediante `dependency-cruiser` (0 violaciones permitidas). |
| **RNF-024** | Cobertura de pruebas | 100 % de las fórmulas financieras y políticas de aislamiento RLS cubiertas por pruebas automatizadas ejecutadas en GitHub Actions; ningún cambio se fusiona con pruebas fallidas. |
| **RNF-025** | Trazabilidad SDD | Cada funcionalidad implementada debe originarse en una especificación aprobada bajo `specs/NNN-nombre/` (`spec.md`, `plan.md`, `tasks.md`) alineada con `.specify/memory/constitution.md`. |
| **RNF-026** | Portabilidad total | Cero acoplamiento a servicios propietarios de nube (sin Vercel-only, sin Supabase Auth). Todo el sistema debe ejecutarse mediante `docker compose up` en cualquier VPS Linux estándar. |
| **RNF-027** | Modelo de costo cero en software | 100 % de las dependencias y herramientas de producción y CI deben ser de licencia libre/open source o nivel gratuito sin restricción comercial. |
| **RNF-028** | Precisión temporal y aritmética | Toda lógica de fechas debe utilizar explícitamente la zona horaria `America/Lima`; ningún cálculo monetario puede usar números de punto flotante (`float`/`double`) en almacenamiento ni agregación. |
| **RNF-029** | Seguridad de caché PWA | El Service Worker debe aplicar política **`Network-Only`** (sin caché en disco) sobre todos los endpoints `/api/*`, respuestas autenticadas y reportes financieros, evitando mostrar saldos obsoletos o filtrar información en dispositivos compartidos; al cerrar sesión o suspenderse el socio, se limpian los cachés locales. |
