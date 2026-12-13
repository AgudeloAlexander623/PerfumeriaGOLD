-- Ejecutar solo en una base desechable recién inicializada con los seeds del proyecto.
\set ON_ERROR_STOP on
\connect catalog_db

DO $$
DECLARE
  product_count INTEGER;
  presentation_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO product_count FROM productos;
  SELECT COUNT(*) INTO presentation_count FROM presentaciones;

  IF product_count <> 30 THEN
    RAISE EXCEPTION 'Se esperaban 30 productos de demostración; se encontraron %.', product_count;
  END IF;

  IF presentation_count <> 90 THEN
    RAISE EXCEPTION 'Se esperaban 90 presentaciones; se encontraron %.', presentation_count;
  END IF;

  IF EXISTS (SELECT 1 FROM presentaciones WHERE stock IS NULL OR stock < 0) THEN
    RAISE EXCEPTION 'Hay presentaciones con stock nulo o negativo.';
  END IF;

  IF EXISTS (SELECT 1 FROM familias_olfativas WHERE slug IS NULL OR BTRIM(slug) = '') THEN
    RAISE EXCEPTION 'Hay familias olfativas sin slug.';
  END IF;

  IF EXISTS (
    SELECT slug FROM familias_olfativas GROUP BY slug HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Hay slugs de familias olfativas duplicados.';
  END IF;

  IF (SELECT COUNT(*) FROM presentaciones WHERE stock = 20) <> presentation_count THEN
    RAISE EXCEPTION 'El seed debe asignar 20 unidades por presentación de demostración.';
  END IF;
END $$;

\connect orders_db

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'pedidos'
       AND column_name = 'numero_pedido'
       AND character_maximum_length >= 40
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'pedidos'
       AND column_name = 'cliente_email'
  ) THEN
    RAISE EXCEPTION 'Faltan columnas del contrato de pedidos.';
  END IF;

  IF to_regclass('public.order_status_history') IS NULL
     OR to_regclass('public.idempotency_keys') IS NULL
     OR to_regclass('public.audit_events') IS NULL THEN
    RAISE EXCEPTION 'Faltan tablas requeridas por pedidos.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'pedidos'::regclass
       AND conname = 'pedidos_estado_check'
       AND PG_GET_CONSTRAINTDEF(oid) LIKE '%paid%'
       AND PG_GET_CONSTRAINTDEF(oid) LIKE '%cancelled%'
  ) THEN
    RAISE EXCEPTION 'Falta la restricción canónica de estados de pedidos.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'idempotency_keys'::regclass
       AND conname = 'idempotency_keys_scope_key_key'
  ) THEN
    RAISE EXCEPTION 'Falta la unicidad de alcance y clave de idempotencia.';
  END IF;
END $$;
