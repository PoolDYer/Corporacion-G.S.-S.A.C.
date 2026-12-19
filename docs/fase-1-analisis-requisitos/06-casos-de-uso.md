# 06 — Casos de Uso Críticos

Este documento especifica en detalle los **10 casos de uso estructuralmente más críticos** del sistema, cubriendo flujos principales, alternos, excepciones y diagramas de secuencia.

## Mapa de casos de uso

```mermaid
flowchart LR
    AP["PLATFORM_ADMIN"] --> CU01["CU-01 Alta atómica de socio"]
    AP --> CU02["CU-02 Suspender y reactivar socio"]

    SO["SOCIO_OWNER"] --> CU03["CU-03 Personalizar marca y contraste"]
    SO --> CU04["CU-04 Configurar dominio propio con SSL"]
    SO --> CU05["CU-05 Registrar venta multi-producto y pérdidas"]
    SO --> CU06["CU-06 Registrar entrada a crédito y financiamiento"]
    SO --> CU07["CU-07 Entregar efectivo y Yape al dueño"]
    SO --> CU08["CU-08 Registrar movimiento USD + presupuesto"]
    SO --> CU09["CU-09 Ajustar stock manual con trazabilidad"]
    SO --> CU10["CU-10 Generar consolidado y exportar con marca"]

    CO["SOCIO_COLLABORATOR"] -. "según permisos" .-> CU05
    CO -. "según permisos" .-> CU07
```

---

## CU-01 — Alta atómica de un nuevo socio

- **Actor principal:** `PLATFORM_ADMIN`
- **Precondiciones:** Sesión activa en consola de plataforma; `slug` no registrado previamente.
- **Postcondiciones:** Socio creado `ACTIVO` con marca inicial, subdominio, 2 áreas con catálogos vacíos y cuenta dueña con contraseña temporal.

### Flujo principal
1. El `PLATFORM_ADMIN` abre "Nuevo Socio" e ingresa: nombre comercial, `slug` de subdominio, nombre del dueño y correo interno (`dueno@<slug>`).
2. El sistema valida formato de `slug` (minúsculas, letras/números/guiones, no reservado como `admin`, `api`, `www`).
3. Dentro de una **única transacción** (`SocioProvisionerFactory`):
   - Inserta `socio` (`estado = 'ACTIVO'`).
   - Inserta `marca` con tema predefinido por defecto.
   - Inserta `dominio` (`tipo = 'SUBDOMINIO'`, `verificado = true`).
   - Inserta `area` 1 (`tipo = 'COMUN'`, `motor = 'COMERCIALIZADORA'`, `proveedor_defecto = 'CORP. G.S. S.A.'`, `interes_credito_bps = 200`).
   - Inserta `area` 2 (`tipo = 'PROPIO'`, `motor = 'GENERICO'`).
   - Crea usuario `SOCIO_OWNER` con contraseña temporal aleatoria de ≥ 12 caracteres (hash `scrypt`, `must_change_password = true`).
   - Registra `socio_evento(accion = 'CREADO')`.
4. El sistema muestra la URL del subdominio y la contraseña temporal **una sola vez** para entrega segura al socio.

### Excepciones
- **E1 (Slug duplicado o reservado):** Transacción abortada; mensaje claro indicando elegir otro slug.
- **E2 (Fallo en BD):** Rollback completo; no quedan socios a medias.

---

## CU-02 — Suspender y reactivar un socio

- **Actor principal:** `PLATFORM_ADMIN`
- **Precondiciones:** Socio existente en estado `ACTIVO` (para suspender) o `SUSPENDIDO` (para reactivar).
- **Postcondiciones:** Estado actualizado, sesiones revocadas (en suspensión), auditoría registrada, datos de negocio intactos.

```mermaid
sequenceDiagram
    participant AP as PLATFORM_ADMIN
    participant API as PlatformAdmin API
    participant DB as PostgreSQL
    participant CACHE as Tenant Cache
    participant USR as Socio / Colaborador

    AP->>API: POST /admin/socios/:id/suspend { motivo }
    API->>DB: BEGIN
    API->>DB: UPDATE socio SET estado='SUSPENDIDO', suspendido_en=now()
    API->>DB: DELETE FROM sesion WHERE socio_id=:id
    API->>DB: INSERT INTO socio_evento (SUSPENDIDO, motivo)
    API->>DB: COMMIT
    API->>CACHE: Invalidate(socioId y sus hosts)
    API-->>AP: 200 OK (Socio suspendido)

    USR->>API: Cualquier petición con cookie anterior
    API->>CACHE: Resolver Host → estado = SUSPENDIDO
    API-->>USR: 403 / Pantalla "Servicio suspendido"
```

---

## CU-03 — Personalizar marca blanca con validación de contraste

- **Actor principal:** `SOCIO_OWNER`
- **Precondiciones:** Socio `ACTIVO`, sesión de dueño verificada.
- **Flujo principal:**
  1. El socio abre `Configuración → Apariencia`.
  2. Selecciona una plantilla o edita nombre de panel, logos (claro/oscuro), ícono PWA, colores (`primario`, `secundario`, `acento`), tipografía, modo y nombres visibles de sus 2 áreas.
  3. El frontend evalúa en vivo la relación de contraste WCAG AA y muestra vista previa.
  4. Al guardar, el backend re-valida `WcagContrastPolicy`, procesa las imágenes con `sharp` (redimensionamiento + limpieza de metadatos) y actualiza `marca` dentro de `withSocio`.
  5. Se invalida la caché de marca del socio; todas las vistas y el `manifest.webmanifest` reflejan el cambio inmediatamente.
- **Excepciones:** Archivo inválido (> 5 MB o tipo no permitido) → HTTP 400; contraste < 4.5:1 → HTTP 422 con sugerencia accesible.

---

## CU-04 — Configurar dominio propio con certificado SSL automático

- **Actor principal:** `SOCIO_OWNER` (con intervención automatizada de **Caddy** y **Let's Encrypt**).

```mermaid
sequenceDiagram
    participant SO as SOCIO_OWNER
    participant APP as Plataforma (branding-domains)
    participant DNS as DNS del Socio
    participant CADDY as Caddy Proxy
    participant LE as Let's Encrypt

    SO->>APP: Registra "panel.miempresa.com"
    APP-->>SO: Instrucciones: CNAME -> app.dominio-principal.com
    SO->>DNS: Crea registro CNAME
    SO->>APP: Clic en "Verificar dominio"
    APP->>DNS: Consulta CNAME / A
    DNS-->>APP: Resuelve hacia el VPS
    APP->>APP: UPDATE dominio SET verificado=true

    Note over CADDY: Primera visita HTTPS a panel.miempresa.com
    CADDY->>APP: GET /api/caddy/ask?domain=panel.miempresa.com
    APP-->>CADDY: 200 OK (verificado y socio ACTIVO)
    CADDY->>LE: Solicita certificado TLS
    LE-->>CADDY: Certificado emitido y auto-renovable
    CADDY->>APP: Proxy con Host: panel.miempresa.com
    APP-->>SO: Panel del socio con su marca blanca
```

- **Excepciones:**
  - **E1 (CNAME no propagado):** retorna estado `PENDIENTE` sin marcar verificado; Caddy nunca emitirá certificado hasta que sea válido.
  - **E2 (Dominio ya reclamado por otro socio):** HTTP 409 Conflict.
  - **E3 (Socio suspendido):** `/api/caddy/ask` o el middleware muestra pantalla de suspendido sin exponer datos.

---

## CU-05 — Registrar venta multi-producto con pérdidas y pagos combinados

- **Actor principal:** `SOCIO_OWNER` (o `SOCIO_COLLABORATOR` autorizado)
- **Precondiciones:** Área `COMUN` activa, productos creados con stock suficiente.

```mermaid
sequenceDiagram
    participant U as Usuario del Socio
    participant UC as RegisterSaleUseCase
    participant DB as PostgreSQL (RLS + Locks)
    participant BUS as EventBus

    U->>UC: POST /ventas { items, perdidas, pagos, fecha, idempotencyKey }
    UC->>DB: BEGIN + SET LOCAL app.socio_id
    UC->>DB: Verifica idempotencyKey (evita duplicado)
    UC->>DB: SELECT stock FROM producto WHERE id IN (...) ORDER BY id FOR UPDATE
    alt Stock insuficiente en algún producto
        UC->>DB: ROLLBACK
        UC-->>U: 409 InsufficientStockError (lista productos faltantes)
    else Stock suficiente
        UC->>DB: UPDATE producto SET stock = stock - (vendido + perdido)
        UC->>DB: INSERT venta, venta_item, venta_perdida, audit_log
        UC->>DB: COMMIT
        UC->>BUS: Publish(SaleRegistered, StockChanged)
        BUS->>DB: Evalúa alertas de stock mínimo
        UC-->>U: 201 Created (comprobante interno y nuevo stock)
    end
```

---

## CU-06 — Registrar control de entrada por lote a crédito y abono de financiamiento

- **Actor principal:** `SOCIO_OWNER`
- **Flujo principal (Entrada):**
  1. El socio selecciona uno o varios productos y sus cantidades de ingreso.
  2. El sistema prellena `proveedor` con `area.proveedor_defecto` y, si elige modalidad `CREDITO`, muestra `area.interes_credito_bps` (ej. `2 %`).
  3. El servidor calcula en céntimos: `subtotal_lote = Σ(cantidad × precio_compra)`, `monto_financiado = subtotal_lote + round(subtotal_lote × interes_bps / 10000)`.
  4. En una transacción: incrementa el stock de todos los productos, guarda `entrada`, `entrada_item` y genera la deuda única con su saldo pendiente.
- **Flujo alterno (Abono):**
  1. El socio ingresa monto y fecha del abono en `Financiamiento → Pagos`.
  2. El servidor bloquea la fila de `entrada` (`FOR UPDATE`), verifica `fecha >= entrada.fecha` y `monto <= saldo_actual`, inserta `pago_financiamiento` y recalcula el saldo.

---

## CU-07 — Registrar entrega acumulada de efectivo y Yape al dueño

- **Actor principal:** `SOCIO_OWNER` o `SOCIO_COLLABORATOR` autorizado.
- **Flujo principal:**
  1. El usuario abre `Caja → Movimientos de la caja` y visualiza los saldos acumulados disponibles hasta la fecha actual de Lima (`efectivo_disponible`, `yape_disponible`).
  2. Ingresa monto de efectivo y/o Yape a entregar (o elige "Total disponible").
  3. El servidor inicia transacción, aplica `pg_advisory_xact_lock(hashtext(area_id))` (aislado por área), recalcula ambos saldos acumulados en servidor y verifica `efectivo <= efectivo_disponible` y `yape <= yape_disponible`.
  4. Si `efectivo > 0`, crea exactamente una salida vinculada en `tesoreria` (`DELIVERY`) y registra `entrega_caja` guardando saldos previos y responsables. Si solo hay Yape, registra `entrega_caja` sin descontar caja física ni ganancias.

---

## CU-08 — Registrar gasto en USD con evaluación automática de presupuesto

- **Actor principal:** `SOCIO_OWNER` (en Negocio Común o Negocio Propio).
- **Flujo principal:**
  1. Selecciona categoría, moneda `USD` y monto (ej. `US$ 120.00`).
  2. El sistema precarga el tipo de cambio BCRP del día (editable) y calcula `monto_pen_centimos` congelado.
  3. Guarda el gasto dentro de `withSocio` y emite evento `ExpenseRecorded`.
  4. El suscriptor de `budgets-analytics` suma los gastos del mes `AAAA-MM` en esa categoría y compara contra `presupuesto.monto_pen`: si cruza `80 %` o `100 %`, crea la alerta presupuestaria correspondiente en el panel del socio.

---

## CU-09 — Ajuste manual de stock con bloqueo optimista

- **Actor principal:** `SOCIO_OWNER`.
- **Flujo principal:**
  1. Abre "Modificar stock" en un producto; el formulario guarda `expected_stock`.
  2. Ingresa `new_stock` (≥ 0) y `reason` obligatorio.
  3. En transacción: `UPDATE producto SET stock = $new WHERE id = $id AND stock = $expected`.
  4. Si `rowCount === 0`, rechaza con HTTP 409 ("El stock cambió mientras editabas"). Si `1`, inserta `stock_ajuste` y evalúa alertas de stock mínimo. No toca ventas, entradas ni caja.

---

## CU-10 — Generar Dashboard Consolidado y exportar reporte con marca blanca

- **Actor principal:** `SOCIO_OWNER`.
- **Flujo principal:**
  1. El socio selecciona período (`día`, `semana`, `mes`, o rango personalizado) y moneda de visualización (`PEN` o `USD`).
  2. `budgets-analytics` consulta vía `public-api` los agregados de ambas áreas del mismo `socio_id` y compone: resumen Negocio Común + resumen Negocio Propio + Consolidado Individual.
  3. Al pulsar "Exportar PDF" o "Exportar Excel", el Strategy correspondiente (`PdfExporter` o `ExcelExporter`) lee `marca` del socio (logo, nombre, color primario), formatea los montos con neutralización de fórmulas y entrega el archivo descargable.
