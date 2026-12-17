-- Rol y vistas de solo lectura para automatización en orders_db.
-- Requiere ejecutar como usuario administrador de PostgreSQL.

\connect orders_db

-- Crea el rol de automatización sin privilegios de escritura ni administración.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'automation_readonly') THEN
    CREATE ROLE automation_readonly NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END
$$;

-- Usuario técnico de automatización (reemplazar contraseña antes de ejecutar en entorno real).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'automation_reader') THEN
    CREATE USER automation_reader WITH PASSWORD 'CHANGE_ME_AUTOMATION_READER';
  END IF;
END
$$;

GRANT automation_readonly TO automation_reader;
GRANT CONNECT ON DATABASE orders_db TO automation_readonly;
GRANT USAGE ON SCHEMA public TO automation_readonly;

-- Vista agregada: resumen diario de pedidos por estado para reporte A-03 (sin PII).
CREATE OR REPLACE VIEW v_automation_orders_summary AS
SELECT
  DATE(creado_en AT TIME ZONE 'UTC') AS order_date_utc,
  estado AS status,
  COUNT(*)::INT AS orders_count,
  SUM(total_cop)::NUMERIC(12,2) AS total_cop
FROM pedidos
GROUP BY DATE(creado_en AT TIME ZONE 'UTC'), estado;

-- Vista agregada: conteo de carritos inactivos por fecha para reporte A-04 (sin PII).
CREATE OR REPLACE VIEW v_automation_abandoned_carts AS
SELECT
  DATE(actualizado_en AT TIME ZONE 'UTC') AS cart_updated_date_utc,
  COUNT(*)::INT AS carts_count
FROM carritos
GROUP BY DATE(actualizado_en AT TIME ZONE 'UTC');

-- Permisos mínimos: solo lectura sobre vistas de automatización.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM automation_readonly;
GRANT SELECT ON v_automation_orders_summary TO automation_readonly;
GRANT SELECT ON v_automation_abandoned_carts TO automation_readonly;
