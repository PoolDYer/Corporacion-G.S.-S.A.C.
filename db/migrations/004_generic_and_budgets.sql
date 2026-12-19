-- Migración 004: Negocio Propio (Kárdex, Categorías, Movimientos), Presupuestos y Google Sheets por Socio (Specs 006-007)

CREATE TABLE IF NOT EXISTS categoria (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('INGRESO', 'GASTO')),
  nombre text NOT NULL,
  activa boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (area_id, tipo, nombre)
);
CREATE INDEX IF NOT EXISTS categoria_socio_area_idx ON categoria(socio_id, area_id);

CREATE TABLE IF NOT EXISTS mov_recurrente (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('INGRESO', 'GASTO')),
  categoria_id uuid NOT NULL REFERENCES categoria(id),
  detalle text NOT NULL,
  monto_original bigint NOT NULL CHECK (monto_original > 0),
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  dia_mes integer NOT NULL CHECK (dia_mes BETWEEN 1 AND 28),
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mov_financiero (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('INGRESO', 'GASTO')),
  categoria_id uuid NOT NULL REFERENCES categoria(id),
  detalle text NOT NULL,
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  moneda_original char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_original IN ('PEN', 'USD')),
  monto_original bigint NOT NULL CHECK (monto_original > 0),
  tipo_cambio numeric(10,4) NOT NULL DEFAULT 1.0000 CHECK (tipo_cambio > 0),
  comprobante_url text NULL,
  recurrente_id uuid NULL REFERENCES mov_recurrente(id) ON DELETE SET NULL,
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mov_fin_socio_area_fecha_idx ON mov_financiero(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS kardex (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA', 'AJUSTE')),
  cantidad integer NOT NULL CHECK (cantidad > 0),
  costo_unitario_pen bigint NOT NULL CHECK (costo_unitario_pen >= 0),
  costo_promedio_resultante_pen bigint NOT NULL CHECK (costo_promedio_resultante_pen >= 0),
  mov_financiero_id uuid NULL REFERENCES mov_financiero(id) ON DELETE SET NULL,
  detalle text NOT NULL DEFAULT '',
  usuario_id uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kardex_socio_area_fecha_idx ON kardex(socio_id, area_id, fecha DESC);

CREATE TABLE IF NOT EXISTS presupuesto (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  categoria_id uuid NOT NULL REFERENCES categoria(id) ON DELETE CASCADE,
  periodo char(7) NOT NULL CHECK (periodo ~ '^\d{4}-\d{2}$'),
  monto_pen bigint NOT NULL CHECK (monto_pen > 0),
  alerta_80_enviada boolean NOT NULL DEFAULT false,
  alerta_100_enviada boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (area_id, categoria_id, periodo)
);

CREATE TABLE IF NOT EXISTS presupuesto_alerta (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  presupuesto_id uuid NOT NULL REFERENCES presupuesto(id) ON DELETE CASCADE,
  nivel text NOT NULL CHECK (nivel IN ('WARNING_80', 'EXCEEDED_100')),
  porcentaje_alcanzado numeric(6,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (presupuesto_id, nivel)
);

CREATE TABLE IF NOT EXISTS google_conexion (
  socio_id uuid PRIMARY KEY REFERENCES socio(id) ON DELETE CASCADE,
  refresh_token_encrypted text NOT NULL,
  client_id text NOT NULL,
  connected_by uuid NOT NULL REFERENCES usuario(id),
  connected_at timestamptz NOT NULL DEFAULT now()
);

-- RLS FORZADO en las 7 tablas (MQ-01) y CERO permisos a platform_admin_db (MQ-02)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categoria', 'mov_recurrente', 'mov_financiero', 'kardex',
    'presupuesto', 'presupuesto_alerta', 'google_conexion'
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
