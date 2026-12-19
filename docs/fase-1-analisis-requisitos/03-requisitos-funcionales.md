# 03 — Requisitos Funcionales

Cada requisito posee un identificador único (`RF-XXX`), prioridad **MoSCoW** (`Must`, `Should`, `Could`) y asignación a un módulo del monolito modular.

---

## 1. Gestión de Plataforma y Socios (`platform-admin`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-001** | El sistema debe proveer una consola exclusiva para el `PLATFORM_ADMIN` protegida por autenticación independiente. | Must |
| **RF-002** | El `PLATFORM_ADMIN` debe poder registrar un nuevo socio indicando nombre comercial, slug de subdominio único, nombre del usuario dueño y correo interno inicial (`usuario@slug`). | Must |
| **RF-003** | Al crear un socio, el sistema debe aprovisionar atómicamente: (a) su registro de socio en estado `ACTIVO`, (b) su marca inicial por defecto, (c) su subdominio principal, (d) su usuario dueño con contraseña temporal de cambio obligatorio y (e) sus **2 áreas de negocio** (`COMUN` y `PROPIO`) con catálogos de productos vacíos. | Must |
| **RF-004** | El `PLATFORM_ADMIN` debe poder **desactivar (suspender)** a un socio indicando un motivo obligatorio. | Must |
| **RF-005** | Al suspender un socio, el sistema debe revocar instantáneamente todas las sesiones activas del socio y de sus colaboradores, bloquear nuevos inicios de sesión y mostrar una pantalla de servicio suspendido en su dominio/subdominio, conservando intactos todos sus datos. | Must |
| **RF-006** | El `PLATFORM_ADMIN` debe poder **reactivar** a un socio suspendido, restaurando el acceso del socio y sus colaboradores con sus credenciales y datos intactos. | Must |
| **RF-007** | El sistema debe mantener un historial inmutable de eventos de plataforma (`CREADO`, `SUSPENDIDO`, `REACTIVADO`, `PASSWORD_RESET`, `DOMINIO_ACTUALIZADO`) con fecha, autor y motivo. | Must |
| **RF-008** | El `PLATFORM_ADMIN` debe poder generar una nueva contraseña temporal para el usuario dueño de un socio en caso de pérdida de acceso. | Must |
| **RF-009** | El `PLATFORM_ADMIN` debe poder consultar indicadores técnicos de salud del servidor (espacio en disco, estado de PostgreSQL, fecha del último respaldo) sin visualizar ninguna cifra financiera de socios. | Should |

---

## 2. Identidad, Acceso y Colaboradores (`identity-access`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-010** | El inicio de sesión debe validar credenciales (correo interno y contraseña con `scrypt` + salt), pertenencia del usuario al socio correspondiente al `Host` accedido y estado `ACTIVO` tanto del usuario como del socio. | Must |
| **RF-011** | Los usuarios creados con contraseña temporal o restablecida deben ser redirigidos obligatoriamente a cambiar su contraseña antes de acceder a cualquier operación. | Must |
| **RF-012** | El sistema debe gestionar sesiones revocables (duración 8 horas) almacenadas mediante hash en servidor y cookies `HttpOnly`, `SameSite=Lax` y `Secure` en producción. | Must |
| **RF-013** | El sistema debe limitar intentos fallidos de inicio de sesión (máximo 10 intentos por cuenta/IP en una ventana persistente de 15 minutos). | Must |
| **RF-014** | El `SOCIO_OWNER` debe poder crear, desactivar, reactivar y restablecer contraseñas de sus colaboradores dentro de su propio espacio. | Must |
| **RF-015** | El sistema debe almacenar una estructura de permisos granulares por módulo y área para cada colaborador, preparada para activar perfiles sin cambios de código cuando se definan definitivamente. | Must |
| **RF-016** | El sistema debe soportar un límite configurable de colaboradores por socio (`max_colaboradores`, inicialmente flexible/pendiente para el futuro). | Should |

---

## 3. Marca Blanca, Estilos y Dominios (`branding-domains`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-017** | El `SOCIO_OWNER` debe poder personalizar: nombre visible del panel, logotipo (versión clara y oscura), ícono/favicon, color primario, color secundario, color de acento, tipografía (de una lista curada) y modo claro/oscuro. | Must |
| **RF-018** | El editor de apariencia debe ofrecer **vista previa en tiempo real** antes de guardar los cambios y al menos 6 plantillas de tema predefinidas. | Must |
| **RF-019** | El sistema debe validar automáticamente la relación de contraste **WCAG AA** (≥ 4.5:1 para texto normal) sobre los colores elegidos y advertir o bloquear combinaciones ilegibles. | Must |
| **RF-020** | El `SOCIO_OWNER` debe poder personalizar los nombres visibles de sus dos áreas de negocio (por ejemplo, renombrar "Negocio Común" y "Negocio Propio" en su menú y reportes). | Must |
| **RF-021** | Los cambios de marca deben aplicarse dinámicamente mediante variables CSS en toda la interfaz, en la pantalla de login de su dominio y en las exportaciones PDF/Excel del socio, sin afectar a ningún otro socio. | Must |
| **RF-022** | El sistema debe funcionar como **Aplicación Web Progresiva (PWA) instalable por socio**, generando dinámicamente `/manifest.webmanifest` por dominio/subdominio con el nombre del panel, color primario, color de fondo, modo `standalone` e íconos generados (`192×192`, `512×512` y `maskable-512`) propios del socio. | Must |
| **RF-023** | Cada socio debe disponer automáticamente de un subdominio bajo el dominio principal (`<slug>.<dominio-principal>`). | Must |
| **RF-024** | El `SOCIO_OWNER` debe poder registrar un **dominio propio** (ej. `panel.miempresa.com`), recibir instrucciones de registro `CNAME` y disparar una verificación DNS desde el panel. | Must |
| **RF-025** | El sistema debe exponer un endpoint interno de autorización TLS (`/api/caddy/ask`) que autorice la emisión automática de certificados HTTPS únicamente para subdominios válidos o dominios propios verificados pertenecientes a socios activos. | Must |

### 3.1 Requisitos específicos de la Aplicación Web Progresiva (PWA)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-065** | La PWA debe ser instalable desde el navegador en **Android (Chrome/Edge)**, **iOS (Safari — "Agregar a pantalla de inicio" con `apple-touch-icon` 180×180 y metadatos `apple-mobile-web-app`)** y **Escritorio (Chrome/Edge)**, mostrando la identidad visual exclusiva del socio sin mencionar a otros socios. | Must |
| **RF-066** | El sistema debe registrar un **Service Worker** por origen (subdominio o dominio propio) que cachee únicamente activos estáticos y el cascarón de interfaz (*App Shell*), y muestre una **pantalla amigable de "Sin conexión"** cuando no haya red, impidiendo operaciones financieras offline que puedan generar conflictos de stock o caja. | Must |
| **RF-067** | La PWA debe notificar de forma no intrusiva cuando exista una nueva versión desplegada de la plataforma para recargar con seguridad, y **purgar cualquier caché local del navegador** al cerrar sesión o al suspenderse el socio. | Must |

---

## 4. Áreas de Negocio, Catálogo e Inventario Base (`areas-catalog`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-026** | Cada socio debe contar con un selector rápido en el panel para cambiar entre **Negocio Común**, **Negocio Propio** y **Consolidado**. | Must |
| **RF-027** | El área de **Negocio Común** de cada socio debe inicializarse con parámetros por defecto: proveedor `CORP. G.S. S.A.` e interés de crédito `2 %` (`200 bps`). | Must |
| **RF-028** | Cada `SOCIO_OWNER` debe poder editar libremente el proveedor por defecto y la tasa de interés de crédito de su Negocio Común, sin que dicha edición afecte a ningún otro socio. | Must |
| **RF-029** | Ambos catálogos (Negocio Común y Negocio Propio) deben iniciar **vacíos**; cada socio crea, edita y desactiva sus propios productos (código único dentro del área, nombre, unidad de medida, precio de venta, precio de compra y stock mínimo). | Must |
| **RF-030** | La edición del precio unitario de venta o compra de un producto no debe alterar el stock existente ni recalcular ventas o entradas históricas. | Must |
| **RF-031** | El `SOCIO_OWNER` debe poder realizar **ajustes manuales de stock** (admitiendo 0) exigiendo motivo obligatorio, validando concurrencia optimista y registrando stock anterior, nuevo, responsable y fecha en trazabilidad. | Must |
| **RF-032** | El sistema debe generar y resolver automáticamente **notificaciones de stock mínimo** cuando el stock de un producto caiga por debajo o igual a su umbral configurado. | Must |
| **RF-033** | El catálogo debe calcular y mostrar en tiempo real por producto y en totales del área: `STOCK`, `CAPITAL`, `INVERSION` y `GANANCIA proyectada`. | Must |

---

## 5. Multi-Moneda PEN / USD (`currency`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-034** | El sistema debe soportar el registro de operaciones financieras (ventas, entradas, gastos, ingresos, pagos, presupuestos) en **Soles (PEN)** o **Dólares (USD)**. | Must |
| **RF-035** | Un proceso programado diario debe consultar el tipo de cambio oficial de la API pública del **BCRP** (compra y venta) y almacenarlo en historial, usando el último día hábil en fines de semana o feriados. | Must |
| **RF-036** | Al registrar una operación en USD, el sistema debe sugerir el tipo de cambio vigente (permitiendo ajuste manual justificado) y congelar `moneda_original`, `monto_original`, `tipo_cambio` y `monto_pen_centimos` para que los reportes históricos no varíen ante fluctuaciones futuras. | Must |
| **RF-037** | Cada socio debe poder alternar la visualización de sus dashboards y reportes entre **PEN** y **USD**. | Must |

---

## 6. Negocio Común — Motor Comercializadora (`commerce-common`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-038** | El sistema debe permitir registrar **ventas multi-producto** con cantidades y precios editables, cálculo automático de subtotales, pago combinado (`efectivo`, `Yape`, `transferencia`, `deuda pendiente`), código de operación digital, detalle y fecha de operación. | Must |
| **RF-039** | El sistema debe permitir registrar **pérdidas de productos** asociadas a una venta en una lista separada con motivo obligatorio; las unidades perdidas se descuentan del stock adicionalmente a las vendidas, sin cobrarse al cliente. | Must |
| **RF-040** | El descuento de stock al vender debe ser **atómico con bloqueo de filas**: si algún producto carece de stock suficiente, la venta completa se revierte; una clave de idempotencia debe evitar duplicados por reintento. | Must |
| **RF-041** | El sistema debe permitir registrar **entradas de mercadería** (individuales o por lote multi-producto) con proveedor (prellenado con el parámetro del socio), fecha, costo de pedido, modalidad (`al contado` o `a crédito`), monto pagado y saldo. | Must |
| **RF-042** | Para entradas a crédito, el sistema debe calcular el total financiado aplicando una sola vez el porcentaje de interés configurado por el socio sobre el total del pedido, creando la deuda en el módulo de **Financiamiento**. | Must |
| **RF-043** | El módulo de **Financiamiento** debe mostrar deuda total, pagos acumulados y saldo pendiente, y permitir registrar **abonos parciales o totales** validando que no superen el saldo ni tengan fecha anterior al crédito, con bloqueo transaccional contra abonos simultáneos. | Must |
| **RF-044** | El sistema debe registrar **gastos operativos** (alimentación, pasajes, etc.) y **gastos fijos** (alquiler, servicios, fletes, etc.) con fecha, descripción, monto y moneda. | Must |
| **RF-045** | El sistema debe permitir registrar una **apertura física de caja** única por fecha y área, así como deudas manuales y depósitos bancarios. | Must |
| **RF-046** | El sistema debe permitir registrar **entregas de efectivo y Yape al dueño** (separadas o combinadas) validando límites acumulados pendientes hasta la fecha actual de Lima, serializadas por área para impedir sobregiros concurrentes. | Must |
| **RF-047** | El sistema debe gestionar la **Cuenta Corriente** del área con ingresos manuales, retiros con motivo y fecha, cálculo de `TOTAL SEMANAL` (lunes–domingo) y `TOTAL ACUMULADO` histórico. | Must |
| **RF-048** | El sistema debe calcular y mostrar las vistas **Diaria, Semanal y Mensual** con ambas métricas validadas: `total de caja`, `Caja neta` y `Disponible en caja`. | Must |
| **RF-049** | El módulo de **Ganancias** debe desglosar `ventas − costo histórico vendido − gastos operativos − gastos fijos − costo histórico de pérdidas`, margen bruto, margen neto e indicar si algún producto carece de costo histórico. | Must |
| **RF-050** | Toda operación relevante debe quedar registrada en **Trazabilidad (auditoría)** del socio con usuario, acción, entidad, fecha y hora exacta. | Must |

---

## 7. Negocio Propio — Motor Genérico (`generic-business`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-051** | El `SOCIO_OWNER` debe poder definir el rubro de su Negocio Propio y elegir iniciar con categorías vacías o precargar una **plantilla de categorías de ingresos/gastos** editable según rubro (comercio, servicios, restaurante, transporte, etc.). | Must |
| **RF-052** | El sistema debe permitir crear, editar y desactivar categorías personalizadas de ingresos y gastos propias del socio. | Must |
| **RF-053** | El sistema debe permitir registrar **ingresos y gastos** con fecha, categoría, monto, moneda (PEN/USD), descripción y comprobante adjunto opcional (imagen/PDF). | Must |
| **RF-054** | El sistema debe soportar **movimientos recurrentes** (ej. alquiler, sueldos, suscripciones) con periodicidad mensual para agilizar la carga. | Should |
| **RF-055** | El sistema debe proveer un **inventario general con kárdex** (entradas, salidas y ajustes) valorizado por **costo promedio ponderado** en PEN, permitiendo vincular opcionalmente una entrada como gasto y una salida como ingreso. | Must |
| **RF-056** | El sistema debe permitir importar movimientos o productos iniciales desde archivos Excel/CSV validados. | Should |
| **RF-057** | El `SOCIO_OWNER` debe poder habilitar opcionalmente el modo comercializadora (ventas + caja) también en su Negocio Propio si su rubro particular es de venta minorista. | Could |

---

## 8. Presupuestos, Consolidado y Reportes (`budgets-analytics`)

| ID | Requisito Funcional | Prioridad |
|---|---|---|
| **RF-058** | El socio debe poder definir **presupuestos mensuales** por categoría y por área (disponible tanto en Negocio Común como en Negocio Propio). | Must |
| **RF-059** | El sistema debe calcular el porcentaje de ejecución presupuestaria en tiempo real y disparar **alertas visibles en el panel al alcanzar el 80 % y el 100 %** del presupuesto de una categoría. | Must |
| **RF-060** | El **Dashboard Consolidado del Socio** debe presentar únicamente para ese socio: ingresos, gastos, ganancia neta, valor de inventario y ejecución presupuestaria desglosados por Negocio Común, Negocio Propio y **Total Consolidado Individual** (en PEN o USD). | Must |
| **RF-061** | El sistema debe mostrar gráficos interactivos: evolución mensual de ingresos vs. gastos, distribución de gastos por categoría, margen por área y comparativo presupuesto vs. real. | Must |
| **RF-062** | El sistema debe exportar reportes (Estado de Ganancias y Pérdidas, Inventario/Kárdex, Presupuestos y Ventas/Caja del período) en formatos **Excel (`.xlsx`)** y **PDF**, encabezados con el **logo, nombre y color primario del socio**. | Must |
| **RF-063** | El sistema debe soportar la conexión opcional a **Google Sheets por socio** (credenciales OAuth cifradas individualmente con AES-256-GCM) para generar hojas de reporte en el Drive propio de cada socio. | Could |
| **RF-064** | Ningún endpoint, consulta SQL ni exportación puede combinar, agregar ni exponer información de más de un socio. | Must |
