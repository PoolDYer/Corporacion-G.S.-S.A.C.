-- Migración 002: Trazabilidad de stock, alertas de stock mínimo y tipo de cambio BCRP (Spec 004)

CREATE TABLE IF NOT EXISTS stock_ajuste (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  producto_id uuid NULL REFERENCES producto(id) ON DELETE SET NULL,
  codigo text NOT NULL,
  nombre text NOT NULL,
  stock_anterior integer NOT NULL CHECK (stock_anterior >= 0),
  stock_nuevo integer NOT NULL CHECK (stock_nuevo BETWEEN 0 AND 1000000),
  motivo text NOT NULL,
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_ajuste_socio_area_idx ON stock_ajuste(socio_id, area_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stock_alerta (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
  codigo text NOT NULL,
  nombre text NOT NULL,
  stock integer NOT NULL CHECK (stock >= 0),
  stock_minimo integer NOT NULL CHECK (stock_minimo >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz NULL,
  read_at timestamptz NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_alerta_active_prod_idx
  ON stock_alerta(producto_id) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS stock_alerta_socio_area_idx ON stock_alerta(socio_id, area_id, created_at DESC);

-- Tabla global de tipo de cambio oficial BCRP (sin datos privados de socios)
CREATE TABLE IF NOT EXISTS tipo_cambio (
  fecha date PRIMARY KEY,
  compra numeric(10,4) NOT NULL CHECK (compra > 0),
  venta numeric(10,4) NOT NULL CHECK (venta > 0),
  fuente text NOT NULL DEFAULT 'BCRP',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS FORZADO en tablas de negocio (MQ-01) y CERO permisos a platform_admin_db (MQ-02)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stock_ajuste', 'stock_alerta'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_app_isolation ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_app_isolation ON %I FOR ALL TO app_user USING (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid) WITH CHECK (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid)',
      t, t
    );
  END LOOP;
END $$;

REVOKE ALL ON stock_ajuste, stock_alerta, tipo_cambio FROM PUBLIC, app_user, platform_admin_db;
GRANT SELECT, INSERT, UPDATE, DELETE ON stock_ajuste, stock_alerta TO app_user;
GRANT SELECT, INSERT, UPDATE ON tipo_cambio TO app_user;
