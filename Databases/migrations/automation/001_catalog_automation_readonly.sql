-- Rol y vistas de solo lectura para automatización en catalog_db.
-- Requiere ejecutar como usuario administrador de PostgreSQL.

\connect catalog_db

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
GRANT CONNECT ON DATABASE catalog_db TO automation_readonly;
GRANT USAGE ON SCHEMA public TO automation_readonly;

-- Vista agregada: stock de presentaciones activas para reporte A-02 (sin PII).
CREATE OR REPLACE VIEW v_automation_low_stock AS
SELECT
  p.id AS product_id,
  p.slug AS product_slug,
  pr.id AS presentation_id,
  pr.sku,
  pr.tamano_ml,
  pr.precio_cop,
  pr.stock,
  pr.activa AS variant_active
FROM productos p
JOIN presentaciones pr ON pr.producto_id = p.id
WHERE p.activo = TRUE
  AND pr.activa = TRUE;

-- Vista agregada: indicadores de calidad de catálogo para reporte A-05.
CREATE OR REPLACE VIEW v_automation_catalog_quality AS
SELECT
  p.id AS product_id,
  p.slug AS product_slug,
  p.activo,
  (p.url_imagen IS NULL OR btrim(p.url_imagen) = '') AS missing_image,
  (p.descripcion IS NULL OR btrim(p.descripcion) = '') AS missing_description,
  COUNT(pr.id) AS variants_count,
  COUNT(pr.id) FILTER (WHERE pr.activa = TRUE) AS active_variants_count
FROM productos p
LEFT JOIN presentaciones pr ON pr.producto_id = p.id
GROUP BY p.id, p.slug, p.activo, p.url_imagen, p.descripcion;

-- Permisos mínimos: solo lectura sobre vistas de automatización.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM automation_readonly;
GRANT SELECT ON v_automation_low_stock TO automation_readonly;
GRANT SELECT ON v_automation_catalog_quality TO automation_readonly;
