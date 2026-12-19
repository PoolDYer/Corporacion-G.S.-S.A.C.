-- Migración 001: Roles de mínimo privilegio, núcleo multi-tenant y RLS forzado
-- Cumple RNF-001, RNF-002, MQ-01, MQ-02 y Constitución Principio III

-- 1. Roles de runtime (nunca usar superusuario postgres en runtime)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD 'dev_app_change_me';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'platform_admin_db') THEN
    CREATE ROLE platform_admin_db LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD 'dev_admin_change_me';
  END IF;
END $$;

-- 2. Control de migraciones
CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Consola del Administrador de la Plataforma (totalmente separada de socios)
CREATE TABLE IF NOT EXISTS platform_admin (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_session (
  token_hash text PRIMARY KEY,
  platform_admin_id uuid NOT NULL REFERENCES platform_admin(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_session_admin_idx ON platform_session(platform_admin_id);

-- 4. Núcleo Multi-Tenant: Socios, Eventos, Marca Blanca y Dominios
CREATE TABLE IF NOT EXISTS socio (
  id uuid PRIMARY KEY,
  nombre_comercial text NOT NULL,
  slug text NOT NULL UNIQUE,
  estado text NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'SUSPENDIDO')),
  max_colaboradores integer NULL CHECK (max_colaboradores IS NULL OR max_colaboradores >= 0),
  suspendido_en timestamptz NULL,
  motivo_suspension text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS socio_evento (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  platform_admin_id uuid NOT NULL REFERENCES platform_admin(id),
  accion text NOT NULL CHECK (accion IN ('CREADO', 'SUSPENDIDO', 'REACTIVADO', 'PASSWORD_RESET', 'DOMINIO_ACTUALIZADO')),
  motivo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS socio_evento_socio_idx ON socio_evento(socio_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marca (
  socio_id uuid PRIMARY KEY REFERENCES socio(id) ON DELETE CASCADE,
  nombre_panel text NOT NULL,
  logo_claro_url text NULL,
  logo_oscuro_url text NULL,
  icono_pwa_url text NULL,
  color_primario char(7) NOT NULL DEFAULT '#1d4ed8',
  color_secundario char(7) NOT NULL DEFAULT '#0f172a',
  color_acento char(7) NOT NULL DEFAULT '#0ea5e9',
  tipografia text NOT NULL DEFAULT 'system-ui',
  modo text NOT NULL DEFAULT 'light' CHECK (modo IN ('light', 'dark')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dominio (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  host text NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('SUBDOMINIO', 'PROPIO')),
  verificado boolean NOT NULL DEFAULT false,
  verificado_en timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dominio_socio_idx ON dominio(socio_id);

-- 5. Áreas de negocio (2 por socio: COMUN y PROPIO)
CREATE TABLE IF NOT EXISTS area (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('COMUN', 'PROPIO')),
  motor text NOT NULL CHECK (motor IN ('COMERCIALIZADORA', 'GENERICO')),
  nombre_visible text NOT NULL,
  rubro text NOT NULL DEFAULT '',
  proveedor_defecto text NOT NULL DEFAULT '',
  interes_credito_bps integer NOT NULL DEFAULT 0 CHECK (interes_credito_bps BETWEEN 0 AND 10000),
  moneda_base char(3) NOT NULL DEFAULT 'PEN' CHECK (moneda_base IN ('PEN', 'USD')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (socio_id, tipo)
);
CREATE INDEX IF NOT EXISTS area_socio_idx ON area(socio_id);

-- 6. Identidad y acceso por socio (dueño + colaboradores)
CREATE TABLE IF NOT EXISTS usuario (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('SOCIO_OWNER', 'SOCIO_COLLABORATOR')),
  active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS usuario_socio_email_active_idx
  ON usuario(socio_id, email) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS usuario_permiso (
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_tipo text NOT NULL CHECK (area_tipo IN ('COMUN', 'PROPIO')),
  modulo text NOT NULL,
  puede_leer boolean NOT NULL DEFAULT false,
  puede_escribir boolean NOT NULL DEFAULT false,
  PRIMARY KEY (usuario_id, area_tipo, modulo)
);

CREATE TABLE IF NOT EXISTS sesion (
  token_hash text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesion_socio_idx ON sesion(socio_id);
CREATE INDEX IF NOT EXISTS sesion_usuario_idx ON sesion(usuario_id);

CREATE TABLE IF NOT EXISTS login_attempt (
  key text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

-- 7. Primera tabla de negocio (catálogo vacío por socio/área — prueba real de MQ-01 y MQ-02)
CREATE TABLE IF NOT EXISTS producto (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES socio(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES area(id) ON DELETE CASCADE,
  codigo text NOT NULL,
  nombre text NOT NULL,
  unidad_medida text NOT NULL DEFAULT 'UND',
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0 AND stock <= 1000000),
  precio_venta_pen bigint NOT NULL DEFAULT 0 CHECK (precio_venta_pen >= 0),
  precio_compra_pen bigint NULL CHECK (precio_compra_pen IS NULL OR precio_compra_pen >= 0),
  costo_promedio_pen bigint NOT NULL DEFAULT 0 CHECK (costo_promedio_pen >= 0),
  stock_minimo integer NOT NULL DEFAULT 10 CHECK (stock_minimo >= 0),
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (area_id, codigo)
);
CREATE INDEX IF NOT EXISTS producto_socio_area_idx ON producto(socio_id, area_id);

-- 8. Row Level Security FORZADO para app_user (MQ-01)
ALTER TABLE socio ENABLE ROW LEVEL SECURITY;
ALTER TABLE socio FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS socio_app_isolation ON socio;
CREATE POLICY socio_app_isolation ON socio
  FOR SELECT TO app_user
  USING (id = NULLIF(current_setting('app.socio_id', true), '')::uuid);

DROP POLICY IF EXISTS socio_platform_admin_all ON socio;
CREATE POLICY socio_platform_admin_all ON socio
  FOR ALL TO platform_admin_db
  USING (true) WITH CHECK (true);

-- Políticas homogéneas por socio_id para tablas con acceso de app_user y platform_admin_db (gestión)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['marca', 'dominio', 'area', 'usuario', 'sesion'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_app_isolation ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_app_isolation ON %I FOR ALL TO app_user USING (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid) WITH CHECK (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid)',
      t, t
    );
    EXECUTE format('DROP POLICY IF EXISTS %I_platform_admin_all ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_platform_admin_all ON %I FOR ALL TO platform_admin_db USING (true) WITH CHECK (true)',
      t, t
    );
  END LOOP;
END $$;

-- Políticas estrictas EXCLUSIVAS para app_user en tablas de negocio (SIN política ni GRANT para platform_admin_db)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuario_permiso', 'producto'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_app_isolation ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_app_isolation ON %I FOR ALL TO app_user USING (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid) WITH CHECK (socio_id = NULLIF(current_setting(''app.socio_id'', true), '''')::uuid)',
      t, t
    );
  END LOOP;
END $$;

-- 9. Privilegios mínimos (REVOKE global + GRANT explícito por rol) — MQ-02
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, app_user, platform_admin_db;
GRANT USAGE ON SCHEMA public TO app_user, platform_admin_db;

-- Permisos de app_user (operación de socios sujeta a RLS forzado)
GRANT SELECT ON socio TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON marca, dominio, area, usuario, usuario_permiso, sesion, login_attempt, producto TO app_user;

-- Permisos de platform_admin_db (SOLO gestión de socios; CERO permisos sobre producto o finanzas)
GRANT SELECT, INSERT, UPDATE, DELETE ON platform_admin, platform_session, login_attempt TO platform_admin_db;
GRANT SELECT, INSERT, UPDATE ON socio, socio_evento, marca, dominio, area, usuario TO platform_admin_db;
GRANT SELECT, DELETE ON sesion TO platform_admin_db;
