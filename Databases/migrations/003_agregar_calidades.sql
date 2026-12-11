-- ⚠️  PROPUESTA / ALTERNATIVA (NO APLICAR con el backend actual)
-- Este modelo (inventario/calidades) NO es compatible con Backend/services/catalog,
-- que actualmente lee/escribe `presentaciones.stock` (ver Databases/init/003_catalog_db.sql).
-- Aplicarlo rompería catálogo. Mantener solo como referencia hasta que exista código compatible.
--
\connect catalog_db

CREATE TABLE calidades (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo       VARCHAR(20)  NOT NULL UNIQUE,
    descripcion  VARCHAR(255)
);

ALTER TABLE productos ADD COLUMN calidad_id UUID REFERENCES calidades(id);

CREATE INDEX idx_productos_calidad ON productos(calidad_id);