-- ⚠️  PROPUESTA / ALTERNATIVA (NO APLICAR con el backend actual)
-- Este modelo (inventario/calidades) NO es compatible con Backend/services/catalog,
-- que actualmente lee/escribe `presentaciones.stock` (ver Databases/init/003_catalog_db.sql).
-- Aplicarlo rompería catálogo. Mantener solo como referencia hasta que exista código compatible.
--
\connect catalog_db

CREATE TABLE inventario (
    presentacion_id  UUID PRIMARY KEY REFERENCES presentaciones(id) ON DELETE CASCADE,
    cantidad         INT         NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
    actualizado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);