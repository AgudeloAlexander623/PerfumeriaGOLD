\connect orders_db

BEGIN;

ALTER TABLE pedidos
    ADD COLUMN IF NOT EXISTS numero_pedido VARCHAR(40),
    ADD COLUMN IF NOT EXISTS cliente_email VARCHAR(255);

UPDATE pedidos
   SET numero_pedido = 'PPD-LEGACY-' || UPPER(SUBSTRING(REPLACE(id::text, '-', '') FROM 1 FOR 10))
 WHERE numero_pedido IS NULL OR BTRIM(numero_pedido) = '';

ALTER TABLE pedidos
    ALTER COLUMN numero_pedido TYPE VARCHAR(40),
    ALTER COLUMN numero_pedido SET NOT NULL,
    ALTER COLUMN estado SET DEFAULT 'paid';

DO $$
DECLARE
  constraint_record RECORD;
BEGIN
  FOR constraint_record IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'pedidos'::regclass
       AND contype = 'c'
       AND PG_GET_CONSTRAINTDEF(oid) ILIKE '%estado%'
  LOOP
    EXECUTE FORMAT('ALTER TABLE pedidos DROP CONSTRAINT %I', constraint_record.conname);
  END LOOP;
END $$;

UPDATE pedidos SET estado = 'paid' WHERE estado = 'pagado_simulado';
UPDATE pedidos SET estado = 'cancelled' WHERE estado = 'cancelado';

ALTER TABLE pedidos
    ADD CONSTRAINT pedidos_estado_check
    CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint AS constraint_row
      JOIN pg_attribute AS column_row
        ON column_row.attrelid = constraint_row.conrelid
       AND column_row.attname = 'numero_pedido'
     WHERE constraint_row.conrelid = 'pedidos'::regclass
       AND constraint_row.contype = 'u'
       AND constraint_row.conkey = ARRAY[column_row.attnum]::SMALLINT[]
  ) THEN
    ALTER TABLE pedidos
      ADD CONSTRAINT pedidos_numero_pedido_key UNIQUE (numero_pedido);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS order_status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id   UUID        NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado      VARCHAR(20) NOT NULL,
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
DECLARE
  constraint_record RECORD;
BEGIN
  FOR constraint_record IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'order_status_history'::regclass
       AND contype = 'c'
       AND PG_GET_CONSTRAINTDEF(oid) ILIKE '%estado%'
  LOOP
    EXECUTE FORMAT(
      'ALTER TABLE order_status_history DROP CONSTRAINT %I',
      constraint_record.conname
    );
  END LOOP;
END $$;

UPDATE order_status_history SET estado = 'paid' WHERE estado = 'pagado_simulado';
UPDATE order_status_history SET estado = 'cancelled' WHERE estado = 'cancelado';

ALTER TABLE order_status_history
    ALTER COLUMN estado SET NOT NULL,
    ADD CONSTRAINT order_status_history_estado_check
      CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled'));

CREATE INDEX IF NOT EXISTS idx_order_status_history_pedido
    ON order_status_history(pedido_id, creado_en);

INSERT INTO order_status_history (pedido_id, estado, creado_en)
SELECT pedido.id, pedido.estado, pedido.creado_en
  FROM pedidos AS pedido
 WHERE NOT EXISTS (
   SELECT 1
     FROM order_status_history AS history
    WHERE history.pedido_id = pedido.id
 );

CREATE TABLE IF NOT EXISTS idempotency_keys (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope         VARCHAR(120) NOT NULL,
    key           VARCHAR(120) NOT NULL,
    body_hash     VARCHAR(64)  NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'pending',
    response_json JSONB,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    completed_at  TIMESTAMPTZ
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'idempotency_keys'::regclass
       AND conname = 'idempotency_keys_status_check'
  ) THEN
    ALTER TABLE idempotency_keys
      ADD CONSTRAINT idempotency_keys_status_check
      CHECK (status IN ('pending', 'completed'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint AS constraint_row
      JOIN pg_attribute AS scope_column
        ON scope_column.attrelid = constraint_row.conrelid
       AND scope_column.attname = 'scope'
      JOIN pg_attribute AS key_column
        ON key_column.attrelid = constraint_row.conrelid
       AND key_column.attname = 'key'
     WHERE constraint_row.conrelid = 'idempotency_keys'::regclass
       AND constraint_row.contype = 'u'
       AND constraint_row.conkey =
         ARRAY[scope_column.attnum, key_column.attnum]::SMALLINT[]
  ) THEN
    ALTER TABLE idempotency_keys
      ADD CONSTRAINT idempotency_keys_scope_key_key UNIQUE (scope, key);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_created_at
    ON idempotency_keys(created_at);

CREATE TABLE IF NOT EXISTS audit_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    UUID         NOT NULL,
    action      VARCHAR(80)  NOT NULL,
    entity      VARCHAR(40)  NOT NULL,
    entity_id   UUID         NOT NULL,
    summary     TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_events_entity
    ON audit_events(entity, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor
    ON audit_events(actor_id, created_at DESC);

COMMIT;
