# 05 — Diseño de Base de Datos

## 1. Modelo Entidad-Relación (ERD) completo

![Modelo de Datos Multi-Tenant — ERD](../diagramas/modelo-datos-erd.svg)

> Explorar versión interactiva (claro/oscuro + vistas guiadas): [`modelo-datos-erd.html`](../diagramas/modelo-datos-erd.html)

```mermaid
erDiagram
    PLATFORM_ADMIN ||--o{ SOCIO_EVENTO : registra
    SOCIO ||--o{ SOCIO_EVENTO : historial
    SOCIO ||--|| MARCA : personaliza
    SOCIO ||--o{ DOMINIO : "subdominio y propios"
    SOCIO ||--o{ USUARIO : pertenece
    USUARIO ||--o{ SESION : abre
    USUARIO ||--o{ USUARIO_PERMISO : "permisos modulo"
    SOCIO ||--|{ AREA : "tiene 2 areas"

    AREA ||--o{ PRODUCTO : cataloga
    PRODUCTO ||--o{ STOCK_AJUSTE : ajusta
    PRODUCTO ||--o{ STOCK_ALERTA : notifica

    AREA ||--o{ VENTA : registra
    VENTA ||--|{ VENTA_ITEM : detalla
    VENTA ||--o{ VENTA_PERDIDA : registra
    PRODUCTO ||--o{ VENTA_ITEM : vendido
    PRODUCTO ||--o{ VENTA_PERDIDA : perdido

    AREA ||--o{ ENTRADA : abastece
    ENTRADA ||--|{ ENTRADA_ITEM : detalla
    ENTRADA ||--o{ PAGO_FINANCIAMIENTO : abona
    PRODUCTO ||--o{ ENTRADA_ITEM : ingresa

    AREA ||--o{ GASTO : egresa
    AREA ||--o{ TESORERIA : registra
    AREA ||--o{ APERTURA_CAJA : abre
    AREA ||--o{ ENTREGA_CAJA : entrega
    TESORERIA |o--o| ENTREGA_CAJA : vincula
    AREA ||--o{ MOV_BANCO : "cuenta corriente"

    AREA ||--o{ CATEGORIA : clasifica
    CATEGORIA ||--o{ MOV_FINANCIERO : agrupa
    CATEGORIA ||--o{ PRESUPUESTO : limita
    PRODUCTO ||--o{ KARDEX : movimientos

    AREA ||--o{ AUDIT_LOG : traza
    TIPO_CAMBIO ||--o{ VENTA : referencia
```

---

## 2. Convenciones de diseño SQL

1. **Claves primarias:** `uuid` (UUIDv7 preferentemente para mejor localidad de índices B-tree).
2. **Aislamiento obligatorio:** toda tabla de negocio posee `socio_id uuid NOT NULL REFERENCES socio(id)` y, cuando pertenece a un área, `area_id uuid NOT NULL REFERENCES area(id)`.
3. **Dinero sin coma flotante:** todos los importes monetarios son `bigint` en céntimos (`monto_pen bigint`, `monto_original bigint`) con restricciones `CHECK (... >= 0)` o `CHECK (... > 0)`.
4. **Multi-moneda congelada:** las tablas transaccionales (`venta`, `entrada`, `gasto`, `mov_financiero`, `pago_financiamiento`, `presupuesto`) almacenan:
   - `moneda_original text NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN','USD'))`
   - `monto_original bigint NOT NULL`
   - `tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0)`
   - `monto_pen bigint NOT NULL`
5. **Fechas y timestamps:** fechas de negocio como `date` (evaluadas en `America/Lima`) y timestamps técnicos como `timestamptz NOT NULL DEFAULT now()`.

---

## 3. Diccionario resumido de tablas principales

### 3.1 Plataforma, Identidad y Marca
- **`platform_admin`**: `id`, `name`, `email UNIQUE`, `password_hash`, `active`, `created_at`.
- **`socio`**: `id`, `nombre_comercial`, `slug UNIQUE`, `estado CHECK ('ACTIVO','SUSPENDIDO')`, `max_colaboradores int NULL`, `suspendido_en timestamptz NULL`, `created_at`.
- **`socio_evento`**: `id`, `socio_id`, `platform_admin_id`, `accion`, `motivo`, `created_at`.
- **`marca`**: `socio_id PK`, `nombre_panel`, `logo_claro_url`, `logo_oscuro_url`, `icono_pwa_url`, `color_primario`, `color_secundario`, `color_acento`, `tipografia`, `modo CHECK ('light','dark')`, `updated_at`.
- **`dominio`**: `id`, `socio_id`, `host UNIQUE`, `tipo CHECK ('SUBDOMINIO','PROPIO')`, `verificado boolean`, `verificado_en timestamptz`, `created_at`.
- **`usuario`**: `id`, `socio_id`, `name`, `email`, `password_hash`, `role CHECK ('SOCIO_OWNER','SOCIO_COLLABORATOR')`, `active`, `must_change_password`, `deleted_at`, `created_at`. *(Índice único parcial `UNIQUE (socio_id, email) WHERE deleted_at IS NULL`).*
- **`usuario_permiso`**: `usuario_id`, `area_tipo`, `modulo`, `puede_leer`, `puede_escribir`, `PK(usuario_id, area_tipo, modulo)`.
- **`sesion`**: `token_hash PK`, `usuario_id`, `socio_id`, `expires_at`.
- **`login_attempt`**: `key PK`, `attempts int`, `window_start timestamptz`.

### 3.2 Áreas, Catálogo y Moneda
- **`area`**: `id`, `socio_id`, `tipo CHECK ('COMUN','PROPIO')`, `motor CHECK ('COMERCIALIZADORA','GENERICO')`, `nombre_visible`, `rubro`, `proveedor_defecto` (`'CORP. G.S. S.A.'` en común), `interes_credito_bps` (`200` en común, `CHECK (0..10000)`), `moneda_base` (`'PEN'`). *(`UNIQUE (socio_id, tipo)`).*
- **`producto`**: `id`, `socio_id`, `area_id`, `codigo`, `nombre`, `unidad_medida`, `stock int CHECK (>=0)`, `precio_venta_pen bigint CHECK (>=0)`, `precio_compra_pen bigint NULL CHECK (>=0)`, `costo_promedio_pen bigint NOT NULL DEFAULT 0`, `stock_minimo int DEFAULT 10`, `activo boolean`. *(`UNIQUE (area_id, codigo)`).*
- **`stock_ajuste`**: `id`, `socio_id`, `area_id`, `producto_id`, `stock_anterior`, `stock_nuevo`, `motivo`, `usuario_id`, `created_at`.
- **`stock_alerta`**: `id`, `socio_id`, `area_id`, `producto_id`, `stock`, `stock_minimo`, `created_at`, `resolved_at`, `read_at`. *(Índice único activo `WHERE resolved_at IS NULL`).*
- **`tipo_cambio`** *(global sin datos de negocio)*: `fecha date PK`, `compra numeric(10,4)`, `venta numeric(10,4)`, `fuente text`, `created_at`.

### 3.3 Motor Negocio Común (`commerce-common`)
- **`venta`**: `id`, `socio_id`, `area_id`, `idempotency_key`, `fecha`, `detalle`, `efectivo_pen`, `digital_pen`, `deuda_pen`, `metodo`, `referencia`, `total_pen CHECK (total_pen = efectivo_pen + digital_pen + deuda_pen)`, campos multi-moneda, `usuario_id`, `created_at`. *(`UNIQUE (area_id, idempotency_key)`).*
- **`venta_item`**: `id`, `socio_id`, `venta_id`, `producto_id`, `codigo`, `nombre`, `cantidad CHECK (>0)`, `precio_unitario_pen`, `precio_compra_historico_pen`.
- **`venta_perdida`**: `socio_id`, `venta_id`, `producto_id`, `codigo`, `nombre`, `cantidad CHECK (>0)`, `precio_venta_pen`, `precio_compra_historico_pen`, `motivo`, `PK(venta_id, producto_id)`.
- **`entrada`**: `id`, `socio_id`, `area_id`, `fecha`, `proveedor`, `costo_pedido_pen`, `modalidad CHECK ('CONTADO','CREDITO')`, `interes_bps_aplicado`, `deuda_inicial_pen`, `pagado_inicial_pen`, campos multi-moneda, `usuario_id`, `created_at`.
- **`entrada_item`**: `socio_id`, `entrada_id`, `producto_id`, `codigo`, `nombre`, `cantidad CHECK (>0)`, `costo_unitario_pen`, `PK(entrada_id, producto_id)`.
- **`pago_financiamiento`**: `id`, `socio_id`, `area_id`, `entrada_id`, `fecha`, `monto_pen CHECK (>0)`, `detalle`, campos multi-moneda, `usuario_id`, `created_at`.
- **`gasto`**: `id`, `socio_id`, `area_id`, `fecha`, `tipo CHECK ('OPERATING','FIXED')`, `categoria_id NULL`, `detalle`, `monto_pen CHECK (>0)`, campos multi-moneda, `comprobante_url NULL`, `usuario_id`, `created_at`.
- **`tesoreria`**: `id`, `socio_id`, `area_id`, `fecha`, `tipo CHECK ('DEBT','DEPOSIT','DELIVERY')`, `detalle`, `monto_pen CHECK (>0)`, `usuario_id`, `created_at`.
- **`apertura_caja`**: `socio_id`, `area_id`, `fecha`, `monto_pen CHECK (>=0)`, `usuario_id`, `PK(area_id, fecha)`.
- **`entrega_caja`**: `id`, `socio_id`, `area_id`, `idempotency_key`, `fecha`, `efectivo_pen`, `yape_pen`, `efectivo_disponible_previo`, `yape_disponible_previo`, `tesoreria_id UNIQUE NULL`, `detalle`, `usuario_id`, `created_at`. *(Restricciones CHECK garantizan `efectivo_pen <= efectivo_disponible_previo`, `yape_pen <= yape_disponible_previo` y vínculo obligatorio a `tesoreria_id` cuando `efectivo_pen > 0`).*
- **`mov_banco`**: `id`, `socio_id`, `area_id`, `fecha`, `tipo CHECK ('INCOME','WITHDRAWAL')`, `detalle`, `monto_pen CHECK (>0)`, `usuario_id`, `created_at`.

### 3.4 Motor Negocio Propio, Presupuestos y Reportes
- **`categoria`**: `id`, `socio_id`, `area_id`, `tipo CHECK ('INGRESO','GASTO')`, `nombre`, `activa`. *(`UNIQUE (area_id, tipo, nombre)`).*
- **`mov_financiero`**: `id`, `socio_id`, `area_id`, `fecha`, `tipo CHECK ('INGRESO','GASTO')`, `categoria_id`, `detalle`, `monto_pen CHECK (>0)`, campos multi-moneda, `comprobante_url NULL`, `recurrente_id NULL`, `usuario_id`, `created_at`.
- **`mov_recurrente`**: `id`, `socio_id`, `area_id`, `tipo`, `categoria_id`, `detalle`, `monto_original`, `moneda_original`, `dia_mes CHECK (1..28)`, `activo`.
- **`kardex`**: `id`, `socio_id`, `area_id`, `producto_id`, `fecha`, `tipo CHECK ('ENTRADA','SALIDA','AJUSTE')`, `cantidad`, `costo_unitario_pen`, `costo_promedio_resultante_pen`, `mov_financiero_id NULL`, `detalle`, `usuario_id`, `created_at`.
- **`presupuesto`**: `id`, `socio_id`, `area_id`, `categoria_id`, `periodo text CHECK (periodo ~ '^\d{4}-\d{2}$')`, `monto_pen CHECK (>0)`, `alerta_80_enviada boolean`, `alerta_100_enviada boolean`. *(`UNIQUE (area_id, categoria_id, periodo)`).*
- **`google_conexion`**: `socio_id PK`, `refresh_token_encrypted`, `client_id`, `connected_by`, `connected_at`.
- **`audit_log`**: `id`, `socio_id`, `area_id NULL`, `usuario_id`, `accion`, `entidad`, `entidad_id`, `metadata jsonb`, `created_at`.

---

## 4. Plantilla de políticas RLS y bloqueos concurrentes

### Política RLS estándar aplicada a cada tabla de negocio
```sql
ALTER TABLE venta ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta FORCE ROW LEVEL SECURITY;

CREATE POLICY venta_socio_isolation ON venta
  FOR ALL
  TO app_user
  USING (socio_id = NULLIF(current_setting('app.socio_id', true), '')::uuid)
  WITH CHECK (socio_id = NULLIF(current_setting('app.socio_id', true), '')::uuid);
```

### Bloqueos transaccionales sin contención entre socios
- **Ventas concurrentes:** `SELECT id, stock FROM producto WHERE area_id = $1 AND id = ANY($2) ORDER BY id FOR UPDATE` (orden determinista por `id` previene *deadlocks*).
- **Entregas y movimientos de caja:** `SELECT pg_advisory_xact_lock(hashtext($area_id::text))` — serializa operaciones de caja dentro de la misma área, permitiendo que los demás socios operen en paralelo sin espera.

### Índices críticos de rendimiento
- Compuestos por `(socio_id, area_id, fecha DESC)` en `venta`, `entrada`, `gasto`, `tesoreria`, `mov_banco`, `mov_financiero`, `kardex`.
- Compuesto `(socio_id, area_id, created_at DESC)` en `audit_log` y `stock_alerta`.
- Índice único `dominio(host)` para resolución instantánea en cada petición HTTP.
