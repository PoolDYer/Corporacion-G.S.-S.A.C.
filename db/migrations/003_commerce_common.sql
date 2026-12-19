-- Migración 003: Motor Negocio Común (Spec 005)
-- 12 tablas de negocio con FORCE ROW LEVEL SECURITY para app_user y CERO permisos a platform_admin_db

CREATE TABLE IF NOT EXISTS venta (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  idempotency_key text NULL,
  fecha date NOT NULL,
  detalle text NOT NULL DEFAULT '',
  efectivo_pen bigint NOT NULL CHECK (efectivo_pen >= 0),
  digital_pen bigint NOT NULL CHECK (digital_pen >= 0),
  deuda_pen bigint NOT NULL CHECK (deuda_pen >= 0),
  metodo text NOT NULL DEFAULT 'EFECTIVO' CHECK (metodo IN ('EFECTIVO', 'YAPE', 'TRANSFERENCIA', 'MIXTO', 'CREDITO')),
  referencia text NOT NULL DEFAULT '',
  total_pen bigint NOT NULL CHECK (total_pen = efectivo_pen + digital_pen + deuda_pen),
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  monto_original bigint NOT NULL DEFAULT 0,
  tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS venta_area_idempotency_idx
  ON venta(area_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS venta_socio_area_fecha_idx ON venta(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS venta_item (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  venta_id uuid NOT NULL REFERENCES venta(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES producto(id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  cantidad integer NOT NULL CHECK (cantidad > 0),
  precio_unitario_pen bigint NOT NULL CHECK (precio_unitario_pen >= 0),
  precio_compra_historico_pen bigint NULL CHECK (precio_compra_historico_pen IS NULL OR precio_compra_historico_pen >= 0)
);
CREATE INDEX IF NOT EXISTS venta_item_venta_idx ON venta_item(venta_id);

CREATE TABLE IF NOT EXISTS venta_perdida (
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  venta_id uuid NOT NULL REFERENCES venta(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES producto(id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  cantidad integer NOT NULL CHECK (cantidad > 0),
  precio_venta_pen bigint NOT NULL CHECK (precio_venta_pen >= 0),
  precio_compra_historico_pen bigint NULL CHECK (precio_compra_historico_pen IS NULL OR precio_compra_historico_pen >= 0),
  motivo text NOT NULL,
  PRIMARY KEY (venta_id, producto_id)
);

CREATE TABLE IF NOT EXISTS entrada (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  proveedor text NOT NULL,
  costo_pedido_pen bigint NOT NULL CHECK (costo_pedido_pen > 0),
  modalidad text NOT NULL CHECK (modalidad IN ('CONTADO', 'CREDITO')),
  interes_bps_aplicado integer NOT NULL DEFAULT 0 CHECK (interes_bps_aplicado BETWEEN 0 AND 10000),
  deuda_inicial_pen bigint NOT NULL CHECK (deuda_inicial_pen >= 0),
  pagado_inicial_pen bigint NOT NULL CHECK (pagado_inicial_pen >= 0 AND pagado_inicial_pen <= deuda_inicial_pen),
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  monto_original bigint NOT NULL DEFAULT 0,
  tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entrada_socio_area_fecha_idx ON entrada(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS entrada_item (
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  entrada_id uuid NOT NULL REFERENCES entrada(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES producto(id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  cantidad integer NOT NULL CHECK (cantidad > 0),
  costo_unitario_pen bigint NOT NULL CHECK (costo_unitario_pen >= 0),
  PRIMARY KEY (entrada_id, producto_id)
);

CREATE TABLE IF NOT EXISTS pago_financiamiento (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  entrada_id uuid NOT NULL REFERENCES entrada(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  detalle text NOT NULL DEFAULT '',
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  monto_original bigint NOT NULL DEFAULT 0,
  tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pago_fin_entrada_idx ON pago_financiamiento(entrada_id, fecha);

CREATE TABLE IF NOT EXISTS gasto (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('OPERATING', 'FIXED')),
  categoria_id uuid NULL,
  detalle text NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  monto_original bigint NOT NULL DEFAULT 0,
  tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0),
  comprobante_url text NULL,
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gasto_socio_area_fecha_idx ON gasto(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS tesoreria (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('DEBT', 'DEPOSIT', 'DELIVERY')),
  detalle text NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tesoreria_socio_area_fecha_idx ON tesoreria(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS apertura_caja (
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen >= 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (area_id, fecha)
);

CREATE TABLE IF NOT EXISTS entrega_caja (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  idempotency_key text NULL,
  fecha date NOT NULL,
  efectivo_pen bigint NOT NULL CHECK (efectivo_pen >= 0),
  yape_pen bigint NOT NULL CHECK (yape_pen >= 0),
  efectivo_disponible_previo bigint NOT NULL CHECK (efectivo_disponible_previo >= 0),
  yape_disponible_previo bigint NOT NULL CHECK (yape_disponible_previo >= 0),
  tesoreria_id uuid UNIQUE NULL REFERENCES tesoreria(id),
  detalle text NOT NULL DEFAULT '',
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (efectivo_pen > 0 OR yape_pen > 0),
  CHECK (efectivo_pen <= efectivo_disponible_previo AND yape_pen <= yape_disponible_previo),
  CHECK ((efectivo_pen = 0 AND tesoreria_id IS NULL) OR (efectivo_pen > 0 AND tesoreria_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS entrega_area_idempotency_idx
  ON entrega_caja(area_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS mov_banco (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('INCOME', 'WITHDRAWAL')),
  detalle text NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mov_banco_socio_area_fecha_idx ON mov_banco(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NULL REFERENCES area(id) ON DELETE SET NULL,
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  accion text NOT NULL,
  entidad text NOT NULL,
  entidad_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_socio_created_idx ON audit_log(socio_id, created_at DESC);

-- RLS FORZADO en las 12 tablas (MQ-01) y CERO permisos a platform_admin_db (MQ-02)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'venta', 'venta_item', 'venta_perdida',
    'entrada', 'entrada_item', 'pago_financiamiento',
    'gasto', 'tesoreria', 'apertura_caja', 'entrega_caja',
    'mov_banco', 'audit_log'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_app_isolation ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_app_isolation ON %I FOR ALL TO app_user USING (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid) WITH CHECK (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid)',
      t, t
    );
    EXECUTE format('REVOKE ALL ON %I FROM PUBLIC, app_user, platform_admin_db', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO app_user', t);
  END LOOP;
END $$;
