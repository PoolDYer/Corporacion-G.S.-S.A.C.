# 05 — Historias de Usuario

Las historias de usuario se agrupan en **9 Épicas (`EP-01` a `EP-09`)**, redactadas en formato **Como / Quiero / Para** con criterios de aceptación verificables en formato **Dado / Cuando / Entonces (Given / When / Then)**.

---

## EP-01 — Administración de la Plataforma y Ciclo de Vida de Socios

### HU-001 — Crear un nuevo socio desde la consola de plataforma
**Como** Administrador de la plataforma  
**Quiero** registrar un nuevo socio con su nombre comercial, slug y cuenta dueña inicial  
**Para** incorporarlo al sistema en minutos sin tocar código ni desplegar nada nuevo.

- **Criterios de aceptación:**
  - **Dado** que he iniciado sesión como `PLATFORM_ADMIN`, **cuando** envío un nombre comercial, un slug único (`socio-alpha`) y los datos del usuario dueño, **entonces** el sistema crea atómicamente el socio `ACTIVO`, su subdominio `socio-alpha.<dominio>`, su marca inicial, sus 2 áreas (`COMUN` con proveedor `CORP. G.S. S.A.` e interés `2 %`, y `PROPIO` vacío) con catálogos sin productos, y me entrega una contraseña temporal única.
  - **Dado** que el slug ya existe, **cuando** intento registrar el socio, **entonces** el sistema rechaza la operación con error claro y no crea registros parciales.

### HU-002 — Desactivar (suspender) un socio y bloquear todo su espacio
**Como** Administrador de la plataforma  
**Quiero** desactivar temporalmente a un socio indicando un motivo  
**Para** suspender el funcionamiento de sus dos negocios y el acceso de sus colaboradores sin perder sus datos.

- **Criterios de aceptación:**
  - **Dado** un socio en estado `ACTIVO` con sesiones abiertas del dueño y sus 2 colaboradores, **cuando** ejecuto la suspensión con un motivo obligatorio, **entonces** todas sus sesiones se cierran de inmediato, su dominio muestra una página de servicio suspendido, cualquier intento de login es rechazado y toda su información queda intacta en la BD.
  - **Dado** que intento suspender sin indicar motivo, **cuando** envío el formulario, **entonces** el sistema bloquea la acción y solicita un motivo.

### HU-003 — Reactivar un socio suspendido
**Como** Administrador de la plataforma  
**Quiero** reactivar a un socio previamente suspendido  
**Para** que él y sus colaboradores vuelvan a operar inmediatamente con todo como lo dejaron.

- **Criterios de aceptación:**
  - **Dado** un socio `SUSPENDIDO`, **cuando** lo reactivo, **entonces** su estado pasa a `ACTIVO`, se registra el evento en auditoría de plataforma y tanto el socio como sus colaboradores pueden volver a iniciar sesión con sus contraseñas anteriores y ver sus datos intactos.

### HU-004 — Restablecer contraseña del dueño de un socio
**Como** Administrador de la plataforma  
**Quiero** generar una contraseña temporal nueva para el dueño de un socio  
**Para** ayudarlo a recuperar el acceso si olvidó su clave, sin ver sus datos financieros.

- **Criterios de aceptación:**
  - **Dado** un socio `ACTIVO`, **cuando** restablezco la contraseña del dueño, **entonces** sus sesiones previas se revocan, se marca cambio obligatorio de contraseña en el próximo ingreso y el evento queda auditado.

### HU-005 — Privacidad estricta frente al Administrador de la plataforma
**Como** Socio  
**Quiero** tener certeza de que el Administrador de la plataforma no puede ver mis cifras ni productos  
**Para** confiar la gestión financiera de mis dos negocios al sistema.

- **Criterios de aceptación:**
  - **Dado** que un usuario opera con el rol `PLATFORM_ADMIN`, **cuando** navega por su consola o intenta invocar endpoints de negocios/reportes, **entonces** el sistema rechaza el acceso (HTTP 403) y la base de datos deniega cualquier consulta sobre tablas financieras.

---

## EP-02 — Acceso, Seguridad y Gestión de Colaboradores

### HU-006 — Iniciar sesión en el subdominio o dominio del socio
**Como** Socio o Colaborador  
**Quiero** iniciar sesión en mi dominio propio con mi correo interno y contraseña  
**Para** acceder exclusivamente a mi espacio privado con mi marca.

- **Criterios de aceptación:**
  - **Dado** un usuario perteneciente al Socio A, **cuando** intenta iniciar sesión desde el subdominio del Socio B, **entonces** el sistema rechaza las credenciales sin revelar si el usuario existe en otro socio.
  - **Dado** un usuario con contraseña temporal, **cuando** inicia sesión por primera vez, **entonces** debe definir una nueva contraseña antes de poder ver el dashboard.

### HU-007 — Protección contra fuerza bruta en login
**Como** Socio  
**Quiero** que los intentos fallidos repetidos de acceso se bloqueen temporalmente  
**Para** proteger mi cuenta y las de mis colaboradores frente a ataques automatizados.

- **Criterios de aceptación:**
  - **Dado** 10 intentos fallidos consecutivos en menos de 15 minutos, **cuando** ocurre el intento 11, **entonces** el sistema responde HTTP 429 indicando el tiempo de espera restante.

### HU-008 — Administrar colaboradores del socio y sus permisos por módulo
**Como** Socio (`SOCIO_OWNER`)  
**Quiero** crear, desactivar y asignar permisos por módulo a mis colaboradores  
**Para** delegar la operación diaria manteniendo el control sobre información sensible.

- **Criterios de aceptación:**
  - **Dado** que soy `SOCIO_OWNER`, **cuando** creo un colaborador con permisos seleccionados por módulo, **entonces** el colaborador solo puede operar en los módulos autorizados dentro de mi espacio y nunca en el de otro socio.

---

## EP-03 — Personalización de Marca Blanca y Dominios Propios

### HU-009 — Personalizar colores, logotipo, nombre y tipografía con vista previa
**Como** Socio  
**Quiero** editar el nombre de mi panel, subir mi logo y elegir mis colores con vista previa en vivo  
**Para** que mi equipo y yo trabajemos en un sistema con la identidad visual de mi empresa.

- **Criterios de aceptación:**
  - **Dado** que abro `Configuración → Apariencia`, **cuando** elijo colores con contraste válido WCAG AA (≥ 4.5:1) y subo un logo PNG/SVG/WebP ≤ 5 MB, **entonces** la vista previa refleja los cambios al instante y al guardar se aplican en todo mi panel y pantalla de login sin afectar a otros socios.
  - **Dado** que elijo una combinación de texto/fondo con contraste < 4.5:1, **cuando** intento guardar, **entonces** el sistema muestra una advertencia bloqueante y sugiere un ajuste accesible.

### HU-010 — Personalizar nombres de mis dos áreas de negocio y usar plantillas de tema
**Como** Socio  
**Quiero** renombrar mis dos áreas (ej. "Comercializadora Norte" y "Mi Ferretería") y elegir entre temas predefinidos  
**Para** adaptar la interfaz rápidamente sin tener conocimientos de diseño.

- **Criterios de aceptación:**
  - **Dado** que renombro mis áreas en configuración, **cuando** navego por el menú, dashboard o exporto un PDF, **entonces** aparecen mis nombres personalizados en lugar de las etiquetas genéricas.

### HU-011 — Instalar y usar mi panel como PWA en celular y escritorio con mi marca
**Como** Socio o Colaborador  
**Quiero** instalar mi panel como Aplicación Web Progresiva (PWA) en Android, iOS o PC con mi propio nombre comercial, colores e ícono  
**Para** operar ventas, inventario y gastos con experiencia de app nativa sin pagar tiendas móviles ni perder seguridad.

- **Criterios de aceptación:**
  - **Dado** que accedo a mi subdominio o dominio propio sobre HTTPS, **cuando** el navegador solicita `/manifest.webmanifest` y las metaetiquetas de iOS, **entonces** recibe mi nombre de panel, `display: "standalone"`, color primario e íconos generados (`180×180`, `192×192`, `512×512` y `maskable-512`), permitiendo instalar la app en pantalla de inicio.
  - **Dado** que pierdo conexión a Internet mientras uso la PWA, **cuando** intento navegar o registrar una operación, **entonces** veo una pantalla clara de "Sin conexión" sin permitir registros parciales ni mostrar datos cacheados de otro usuario.
  - **Dado** que cierro sesión o mi socio es suspendido, **cuando** se ejecuta el cierre, **entonces** el Service Worker limpia los cachés de sesión y la app instalada exige nueva autenticación (o muestra servicio suspendido).

### HU-012 — Conectar un dominio propio con certificado HTTPS automático
**Como** Socio  
**Quiero** enlazar mi propio dominio (ej. `panel.miempresa.com`) a mi espacio  
**Para** ingresar desde mi dirección web corporativa con candado de seguridad HTTPS.

- **Criterios de aceptación:**
  - **Dado** que registro `panel.miempresa.com`, **cuando** configuro el registro `CNAME` hacia el servidor y pulso "Verificar", **entonces** el sistema confirma el DNS, marca el dominio verificado y Caddy emite automáticamente el certificado Let's Encrypt en la primera visita.
  - **Dado** un dominio no verificado que apunta a la IP del servidor, **cuando** Caddy consulta `/api/caddy/ask`, **entonces** el backend responde HTTP 404 y no se emite certificado.

---

## EP-04 — Áreas de Negocio, Catálogo Propio y Control de Stock

### HU-013 — Alternar rápidamente entre Negocio Común, Negocio Propio y Consolidado
**Como** Socio  
**Quiero** un selector visible en la cabecera para cambiar entre mis dos áreas y mi vista consolidada  
**Para** administrar ambos negocios sin confusiones ni cerrar sesión.

- **Criterios de aceptación:**
  - **Dado** que estoy autenticado, **cuando** cambio de área en el selector, **entonces** los módulos, productos, movimientos y métricas mostrados corresponden estrictamente al área elegida.

### HU-014 — Configurar proveedor e interés de crédito de forma independiente en Negocio Común
**Como** Socio  
**Quiero** editar el proveedor por defecto (`CORP. G.S. S.A.`) y el porcentaje de interés de crédito (`2 %`) de mi Negocio Común  
**Para** reflejar mis condiciones comerciales reales sin alterar la configuración de ningún otro socio.

- **Criterios de aceptación:**
  - **Dado** que cambio mi interés a `3 %` y mi proveedor a `DISTRIBUIDORA SUR`, **cuando** registro una nueva entrada a crédito, **entonces** se aplica `3 %` solo en mi área, mientras los demás socios mantienen sus propios valores intactos y mis créditos históricos conservan la tasa con la que fueron creados.

### HU-015 — Crear y administrar mi propio catálogo de productos desde cero
**Como** Socio  
**Quiero** crear mis propios productos con código, nombre, precio de venta, costo de compra y stock mínimo  
**Para** controlar mi inventario real sin productos precargados que no vendo.

- **Criterios de aceptación:**
  - **Dado** un socio recién creado, **cuando** entra a `Productos` en cualquiera de sus dos áreas, **entonces** el catálogo está vacío.
  - **Dado** que edito el precio de venta o compra de un producto existente, **cuando** guardo, **entonces** el stock no cambia, las ventas pasadas conservan su precio histórico y `CAPITAL`, `INVERSION` y `GANANCIA proyectada` se recalculan.

### HU-016 — Realizar ajuste manual de stock con trazabilidad
**Como** Socio  
**Quiero** ajustar manualmente el stock de un producto indicando un motivo obligatorio  
**Para** corregir diferencias de conteo físico sin crear ventas ni compras falsas.

- **Criterios de aceptación:**
  - **Dado** que abro "Modificar stock" con stock actual `50`, **cuando** ingreso `47` y un motivo, **entonces** el stock pasa a `47`, se registra el ajuste en trazabilidad y no se altera caja ni costos históricos.
  - **Dado** que mientras tenía el formulario abierto otra operación cambió el stock a `48`, **cuando** intento guardar el ajuste, **entonces** el sistema detecta conflicto de concurrencia optimista y solicita recargar antes de aplicar.

### HU-017 — Recibir alertas de stock mínimo
**Como** Socio  
**Quiero** recibir notificaciones cuando un producto llegue o baje de su stock mínimo  
**Para** reabastecer a tiempo y no perder ventas.

- **Criterios de aceptación:**
  - **Dado** un producto con stock mínimo `10` y stock actual `12`, **cuando** vendo `3` unidades, **entonces** se crea una alerta activa; cuando luego registro una entrada que eleva el stock por encima de `10`, la alerta se marca resuelta automáticamente.

---

## EP-05 — Multi-Moneda PEN / USD

### HU-018 — Sincronizar tipo de cambio diario BCRP
**Como** Sistema  
**Quiero** consultar automáticamente el tipo de cambio oficial del BCRP cada día hábil  
**Para** ofrecer conversiones precisas entre soles y dólares sin carga manual diaria.

- **Criterios de aceptación:**
  - **Dado** un día hábil, **cuando** se ejecuta el cron diario, **entonces** guarda fecha, compra y venta en `tipo_cambio`; en sábado/domingo o feriado utiliza el último registro hábil disponible.

### HU-019 — Registrar operaciones en USD con tipo de cambio congelado
**Como** Socio  
**Quiero** registrar ventas, entradas o gastos en dólares usando el tipo de cambio del día (o uno manual)  
**Para** que mis reportes históricos en soles nunca cambien si el dólar sube o baja después.

- **Criterios de aceptación:**
  - **Dado** que registro un gasto de `US$ 100.00` con tipo de cambio `3.75`, **cuando** se guarda, **entonces** almacena `monto_original = 10000` (USD), `tipo_cambio = 3.75` y `monto_pen = 37500` (S/ 375.00), y al cambiar el tipo de cambio al día siguiente este registro mantiene S/ 375.00.

### HU-020 — Alternar visualización de dashboards entre PEN y USD
**Como** Socio  
**Quiero** cambiar la moneda visible de mis tableros y reportes entre S/ y US$  
**Para** analizar mi negocio en la moneda que prefiera en cada momento.

- **Criterios de aceptación:**
  - **Dado** que selecciono `USD` en el selector del dashboard, **cuando** se renderizan las tarjetas y gráficos, **entonces** todos los importes se muestran formateados como `US$ #,##0.00` indicando el tipo de cambio de referencia usado.

---

## EP-06 — Negocio Común (Motor Comercializadora)

### HU-021 — Registrar venta multi-producto con pagos combinados y descuento atómico
**Como** Socio (o Colaborador autorizado)  
**Quiero** registrar ventas de varios productos con pago mixto (efectivo, Yape, transferencia, deuda) y código de operación  
**Para** descontar inventario al instante y cuadrar mi caja sin errores.

- **Criterios de aceptación:**
  - **Dado** una venta de 2 productos con pago `S/ 50 efectivo + S/ 30 Yape`, **cuando** confirmo, **entonces** el stock se descuenta atómicamente con bloqueo de filas, el total coincide exactamente con la suma de medios de pago y un reintento con la misma clave de idempotencia no duplica la venta.
  - **Dado** que uno de los productos no tiene stock suficiente, **cuando** confirmo, **entonces** toda la venta se revierte y ningún producto cambia su stock.

### HU-022 — Registrar pérdidas de productos junto a una venta
**Como** Socio  
**Quiero** registrar unidades perdidas o dañadas en una lista separada con motivo  
**Para** descontarlas del stock y reflejar su costo en mis ganancias sin cobrárselas al cliente.

- **Criterios de aceptación:**
  - **Dado** que vendo 2 unidades y registro 1 unidad perdida con motivo, **cuando** confirmo, **entonces** el stock baja en 3 unidades, el cobro al cliente cubre solo las 2 vendidas y en Ganancias se descuenta el costo histórico de compra de la unidad perdida.

### HU-023 — Registrar control de entrada por lote al contado o a crédito
**Como** Socio  
**Quiero** registrar compras de varios productos al proveedor al contado o a crédito con mi tasa de interés  
**Para** incrementar mi stock y controlar exactamente cuánto debo al proveedor.

- **Criterios de aceptación:**
  - **Dado** una entrada a crédito de S/ 200.00 con tasa configurada del 2 %, **cuando** guardo, **entonces** el stock de cada producto aumenta según su cantidad y se crea una única deuda en Financiamiento por S/ 204.00.
  - **Dado** una entrada al contado, **cuando** guardo, **entonces** `monto_pagado = costo_pedido` y `saldo = 0`.

### HU-024 — Registrar abonos en Financiamiento
**Como** Socio  
**Quiero** registrar pagos parciales o totales contra mis pedidos a crédito  
**Para** conocer mi deuda acumulada y saldo pendiente real.

- **Criterios de aceptación:**
  - **Dado** una deuda con saldo `S/ 204.00` creada el `2026-12-10`, **cuando** intento abonar `S/ 250.00` o con fecha `2026-12-09`, **entonces** el sistema rechaza el abono.
  - **Dado** dos abonos simultáneos de `S/ 150.00` cada uno sobre un saldo de `S/ 204.00`, **cuando** se ejecutan concurrentemente, **entonces** solo uno se acepta y el segundo se rechaza por exceder el saldo.

### HU-025 — Gestionar gastos operativos, gastos fijos y apertura de caja
**Como** Socio  
**Quiero** registrar gastos operativos diarios, gastos fijos y una apertura física de caja por día  
**Para** calcular con exactitud mi `total de caja`, `Caja neta` y `Disponible en caja`.

- **Criterios de aceptación:**
  - **Dado** que ya existe una apertura de caja para la fecha `2026-12-19` en mi área, **cuando** intento crear una segunda apertura para el mismo día, **entonces** el sistema impide el duplicado.

### HU-026 — Registrar entregas acumuladas de efectivo y Yape al dueño
**Como** Socio (o Colaborador autorizado)  
**Quiero** registrar entregas de efectivo y/o Yape al dueño respetando el saldo disponible acumulado  
**Para** llevar control histórico de lo entregado sin permitir entregas mayores al saldo real.

- **Criterios de aceptación:**
  - **Dado** efectivo disponible acumulado `S/ 500.00` y Yape disponible `S/ 200.00`, **cuando** registro entrega de `S/ 300.00` efectivo y `S/ 200.00` Yape, **entonces** el sistema guarda saldos previos y posteriores, descuenta solo el efectivo de caja física (el Yape entregado no resta caja física ni ganancias) y vincula la salida de tesorería para impedir borrado parcial.

### HU-027 — Controlar la Cuenta Corriente semanal y acumulada
**Como** Socio  
**Quiero** registrar depósitos y retiros con motivo en mi cuenta corriente bancaria  
**Para** ver mi `TOTAL SEMANAL` (lunes–domingo) y mi `TOTAL ACUMULADO` histórico.

- **Criterios de aceptación:**
  - **Dado** ingresos semanales de `S/ 2,800.00` y retiros de `S/ 130.00`, **cuando** consulto Cuenta Corriente, **entonces** muestra `TOTAL SEMANAL = S/ 2,670.00` y lo suma progresivamente al `TOTAL ACUMULADO`.

### HU-028 — Consultar Ganancias detalladas del Negocio Común
**Como** Socio  
**Quiero** ver el desglose paso a paso de mi ganancia real diaria, semanal y mensual  
**Para** saber exactamente cuánto gané tras descontar costo de lo vendido, gastos y pérdidas.

- **Criterios de aceptación:**
  - **Dado** ventas con costos históricos conocidos, gastos operativos, gastos fijos y pérdidas, **cuando** abro Ganancias, **entonces** muestra `ventas − costo vendido − gastos operativos − gastos fijos − costo pérdidas`, margen bruto y margen neto.
  - **Dado** una venta cuyo producto no tiene costo de compra registrado, **cuando** consulto Ganancias, **entonces** marca el resultado como "pendiente/parcial" señalando el producto sin costo para evitar cifras engañosas.

---

## EP-07 — Negocio Propio (Motor Genérico)

### HU-029 — Configurar el rubro y categorías personalizadas de mi Negocio Propio
**Como** Socio  
**Quiero** definir el rubro de mi negocio independiente y crear o cargar una plantilla editable de categorías  
**Para** organizar mis ingresos y gastos según la naturaleza real de mi negocio.

- **Criterios de aceptación:**
  - **Dado** que configuro mi Negocio Propio por primera vez, **cuando** elijo una plantilla de rubro (ej. "Restaurante" o "Servicios"), **entonces** se copian categorías editables solo para mi espacio y puedo agregar, renombrar o desactivar cualquiera.

### HU-030 — Registrar ingresos, gastos, comprobantes y recurrentes en Negocio Propio
**Como** Socio  
**Quiero** registrar ingresos y gastos con categoría, moneda y foto/PDF de comprobante, y marcar gastos recurrentes  
**Para** mantener el control completo de mi segundo negocio sin trámites de facturación.

- **Criterios de aceptación:**
  - **Dado** que registro un gasto con archivo JPG/PNG/PDF ≤ 5 MB, **cuando** guardo, **entonces** el archivo se almacena aislado en mi carpeta de socio y solo es descargable con mi sesión activa.

### HU-031 — Llevar inventario general con kárdex y costo promedio ponderado
**Como** Socio  
**Quiero** registrar entradas, salidas y ajustes de inventario en mi Negocio Propio  
**Para** conocer mis existencias, historial de movimientos y valorización por costo promedio.

- **Criterios de aceptación:**
  - **Dado** 10 unidades a costo promedio `S/ 20.00`, **cuando** registro una entrada de 10 unidades a `S/ 30.00`, **entonces** el stock pasa a `20` y el nuevo costo promedio ponderado pasa a `S/ 25.00`; si marco "generar gasto", se crea automáticamente el movimiento financiero vinculado.

---

## EP-08 — Presupuestos, Alertas y Consolidado Individual

### HU-032 — Crear presupuestos mensuales por categoría en ambas áreas
**Como** Socio  
**Quiero** establecer un monto presupuestado mensual para cada categoría de gasto en mi Negocio Común y mi Negocio Propio  
**Para** controlar que mis gastos no se salgan de lo planificado.

- **Criterios de aceptación:**
  - **Dado** un presupuesto de `S/ 1,000.00` en la categoría "Operativos" para `2026-12`, **cuando** registro gastos acumulados de `S/ 820.00`, **entonces** la barra muestra `82 %` y se genera una alerta de umbral `80 %`; al llegar o superar `S/ 1,000.00`, se genera una alerta de `100 %`.

### HU-033 — Visualizar Dashboard Consolidado Individual
**Como** Socio  
**Quiero** ver en una sola pantalla el resumen de mi Negocio Común, mi Negocio Propio y la suma de ambos  
**Para** conocer mi situación financiera total de un vistazo.

- **Criterios de aceptación:**
  - **Dado** ganancia neta de `S/ 4,500.00` en Negocio Común y `S/ 2,300.00` en Negocio Propio, **cuando** abro la vista `Consolidado`, **entonces** muestra ambas cifras por separado y un `Consolidado Total = S/ 6,800.00`, sin incluir datos de ningún otro socio.

---

## EP-09 — Reportes, Exportaciones y Auditoría

### HU-034 — Exportar reportes en Excel y PDF con mi marca blanca
**Como** Socio  
**Quiero** descargar reportes de ganancias, inventario, ventas/caja y presupuestos en Excel y PDF con mi logo y colores  
**Para** archivar o revisar mi gestión con presentación profesional de mi empresa.

- **Criterios de aceptación:**
  - **Dado** que solicito el reporte mensual en PDF o `.xlsx`, **cuando** se genera, **entonces** incluye el logotipo y color primario configurados en mi marca, importes numéricos correctamente formateados y fórmulas neutralizadas contra inyección.

### HU-035 — Exportar reportes a mi propia cuenta de Google Sheets (opcional)
**Como** Socio  
**Quiero** conectar opcionalmente mi propia cuenta de Google para generar hojas de cálculo en mi Google Drive  
**Para** revisar mis reportes desde la nube si así lo prefiero.

- **Criterios de aceptación:**
  - **Dado** que autorizo OAuth (`drive.file`) desde mi configuración, **cuando** pulso "Generar enlace a Google Sheets", **entonces** se crea la hoja en **mi** cuenta de Google sin compartir tokens ni archivos con ningún otro socio.

### HU-036 — Consultar trazabilidad de operaciones de mi espacio
**Como** Socio  
**Quiero** revisar el registro cronológico de quién registró o modificó ventas, entradas, ajustes de stock y movimientos de caja  
**Para** tener auditoría interna completa dentro de mi empresa.

- **Criterios de aceptación:**
  - **Dado** que consulto `Trazabilidad`, **cuando** filtro por fecha o usuario de mi espacio, **entonces** veo usuario, acción, entidad afectada y fecha/hora exacta en `America/Lima`, exclusivamente de mi socio.
