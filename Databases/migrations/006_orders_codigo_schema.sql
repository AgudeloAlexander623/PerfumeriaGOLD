\connect orders_db

-- =====================================================
-- 006_orders_codigo_schema.sql
-- Alinea orders_db al contrato que usa Backend/services/orders.
-- Seguro para DBs existentes (idempotente donde aplica).
-- Requiere privilegios de DDL.
-- =====================================================

BEGIN;

-- 1) Columnas que el código espera en pedidos
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS numero_pedido VARCHAR(30);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cliente_email VARCHAR(255);

-- Backfill de numero_pedido para filas legacy (antes de NOT NULL/UNIQUE)
UPDATE pedidos
   SET numero_pedido = 'PPD-LEGACY-' || UPPER(SUBSTRING(REPLACE(id::text, '-', '') FROM 1 FOR 10))
 WHERE numero_pedido IS NULL OR BTRIM(numero_pedido) = '';

ALTER TABLE pedidos ALTER COLUMN numero_pedido SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pedidos_numero_pedido_key'
  ) THEN
    ALTER TABLE pedidos ADD CONSTRAINT pedidos_numero_pedido_key UNIQUE (numero_pedido);
  END IF;
END $$;

-- 2) Normalizar estados legacy -> canónicos
UPDATE pedidos SET estado = 'paid'      WHERE estado = 'pagado_simulado';
UPDATE pedidos SET estado = 'cancelled' WHERE estado = 'cancelado';

ALTER TABLE pedidos ALTER COLUMN estado SET DEFAULT 'paid';
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_estado_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_check
  CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled'));

-- 3) Historial de estados (usado por checkout/cambio de estado)
CREATE TABLE IF NOT EXISTS order_status_history (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id  UUID        NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado     VARCHAR(20) NOT NULL
               CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled')),
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_order_status_history_pedido
  ON order_status_history(pedido_id, creado_en);

-- 4) Idempotencia (checkout y operaciones sensibles)
CREATE TABLE IF NOT EXISTS idempotency_keys (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope         VARCHAR(120) NOT NULL,
    key           VARCHAR(120) NOT NULL,
    body_hash     VARCHAR(64)  NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'completed')),
    response_json JSONB,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    completed_at  TIMESTAMPTZ,
    UNIQUE (scope, key)
);

-- 5) Auditoría
CREATE TABLE IF NOT EXISTS audit_events (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id   UUID         NOT NULL,
    action     VARCHAR(80)  NOT NULL,
    entity     VARCHAR(40)  NOT NULL,
    entity_id  UUID         NOT NULL,
    summary    TEXT         NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity
  ON audit_events(entity, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor
  ON audit_events(actor_id, created_at DESC);

COMMIT;
