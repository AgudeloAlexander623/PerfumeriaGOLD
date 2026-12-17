-- ⚠️  PROPUESTA / ALTERNATIVA (NO APLICAR con el backend actual)
-- Depende de migraciones alternativas (inventario/calidades) incompatibles con el backend
-- actual de catálogo (que usa `presentaciones.stock`). No ejecutar en entornos del código actual.
--
\connect catalog_db

-- Guardia: evita ejecución accidental sobre el esquema canónico actual.
DO $$
BEGIN
  IF to_regclass('public.inventario') IS NULL THEN
    RAISE EXCEPTION 'Seed 004_inventario.sql es ALTERNATIVA: requiere migracion 002_agregar_inventario.sql (tabla inventario). El backend actual usa presentaciones.stock; NO aplicar en el esquema canonico.';
  END IF;
END
$$;

INSERT INTO inventario (presentacion_id, cantidad)
SELECT id, 10 + ((row_number() OVER (ORDER BY sku)) * 7) % 41
FROM presentaciones
ON CONFLICT DO NOTHING;