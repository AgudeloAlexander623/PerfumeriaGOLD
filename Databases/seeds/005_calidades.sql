-- ⚠️  PROPUESTA / ALTERNATIVA (NO APLICAR con el backend actual)
-- Depende de migraciones alternativas (inventario/calidades) incompatibles con el backend
-- actual de catálogo (que usa `presentaciones.stock`). No ejecutar en entornos del código actual.
--
\connect catalog_db

-- Guardia: evita ejecución accidental sobre el esquema canónico actual.
DO $$
BEGIN
  IF to_regclass('public.calidades') IS NULL OR NOT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'productos'
       AND column_name = 'calidad_id'
  ) THEN
    RAISE EXCEPTION 'Seed 005_calidades.sql es ALTERNATIVA: requiere migracion 003_agregar_calidades.sql (tabla calidades + productos.calidad_id). El backend actual NO usa este modelo; NO aplicar en el esquema canonico.';
  END IF;
END
$$;

-- Calidades: el codigo identifica la gama y la descripcion la explica
INSERT INTO calidades (codigo, descripcion) VALUES
    ('AAA',    'Replica de alta similitud estetica'),
    ('BASICA', 'Copia de similitud estetica basica')
ON CONFLICT (codigo) DO UPDATE SET descripcion = EXCLUDED.descripcion;

-- Asignacion provisional: las marcas 3, 4 y 5 quedan como AAA y el resto como BASICA.
-- Es un marcador, el equipo debe definir la calidad real de cada producto.
UPDATE productos p
SET calidad_id = c.id
FROM calidades c, marcas m
WHERE m.id = p.marca_id
  AND c.codigo = CASE WHEN m.slug IN ('maison-alcor', 'essencia-valdor', 'perfumeria-orvano')
                      THEN 'AAA' ELSE 'BASICA' END;