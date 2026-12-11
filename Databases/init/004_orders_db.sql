-- =====================================================
-- orders_db: direcciones, carritos, pedidos y pagos
-- usuario_id y presentacion_id son referencias logicas
-- (apuntan a otras bases de datos, por eso no tienen FK)
-- =====================================================
\connect orders_db

CREATE TABLE direcciones (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id           UUID         NOT NULL,
    nombre_destinatario  VARCHAR(150) NOT NULL,
    telefono             VARCHAR(20)  NOT NULL,
    departamento         VARCHAR(80)  NOT NULL,
    ciudad               VARCHAR(80)  NOT NULL,
    direccion            VARCHAR(200) NOT NULL,
    referencias          TEXT,
    es_principal         BOOLEAN      NOT NULL DEFAULT FALSE,
    creado_en            TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE carritos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id      UUID        NOT NULL UNIQUE,
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE items_carrito (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carrito_id       UUID NOT NULL REFERENCES carritos(id) ON DELETE CASCADE,
    presentacion_id  UUID NOT NULL,
    cantidad         INT  NOT NULL CHECK (cantidad > 0),
    UNIQUE (carrito_id, presentacion_id)
);

CREATE TABLE pedidos (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id                UUID          NOT NULL,
    numero_pedido             VARCHAR(30)   NOT NULL UNIQUE,
    estado                    VARCHAR(20)   NOT NULL DEFAULT 'paid'
                              CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled')),
    total_cop                 NUMERIC(12,2) NOT NULL CHECK (total_cop >= 0),
    cliente_email             VARCHAR(255),
    envio_nombre_destinatario VARCHAR(150)  NOT NULL,
    envio_telefono            VARCHAR(20)   NOT NULL,
    envio_departamento        VARCHAR(80)   NOT NULL,
    envio_ciudad              VARCHAR(80)   NOT NULL,
    envio_direccion           VARCHAR(200)  NOT NULL,
    envio_referencias         TEXT,
    creado_en                 TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE items_pedido (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id            UUID          NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    presentacion_id      UUID          NOT NULL,
    nombre_producto      VARCHAR(150)  NOT NULL,
    nombre_marca         VARCHAR(100)  NOT NULL,
    tamano_ml            INT           NOT NULL,
    precio_unitario_cop  NUMERIC(12,2) NOT NULL CHECK (precio_unitario_cop >= 0),
    cantidad             INT           NOT NULL CHECK (cantidad > 0)
);

CREATE TABLE pagos (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id  UUID          NOT NULL UNIQUE REFERENCES pedidos(id) ON DELETE CASCADE,
    metodo     VARCHAR(20)   NOT NULL DEFAULT 'simulado',
    estado     VARCHAR(30)   NOT NULL DEFAULT 'aprobado_simulado',
    monto_cop  NUMERIC(12,2) NOT NULL CHECK (monto_cop >= 0),
    creado_en  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- Historial de estados del pedido (usado por backend de orders).
CREATE TABLE order_status_history (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id  UUID        NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado     VARCHAR(20) NOT NULL
               CHECK (estado IN ('paid', 'preparing', 'shipped', 'delivered', 'cancelled')),
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Idempotencia de operaciones (checkout y otras acciones sensibles).
CREATE TABLE idempotency_keys (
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

-- Auditoría de acciones de pedidos/direcciones (actor/entidad/resumen).
CREATE TABLE audit_events (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id   UUID         NOT NULL,
    action     VARCHAR(80)  NOT NULL,
    entity     VARCHAR(40)  NOT NULL,
    entity_id  UUID         NOT NULL,
    summary    TEXT         NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_direcciones_usuario  ON direcciones(usuario_id);
CREATE INDEX idx_pedidos_usuario      ON pedidos(usuario_id);
CREATE INDEX idx_items_pedido_pedido  ON items_pedido(pedido_id);
CREATE INDEX idx_order_status_history_pedido ON order_status_history(pedido_id, creado_en);
CREATE INDEX idx_audit_events_entity   ON audit_events(entity, entity_id, created_at DESC);
CREATE INDEX idx_audit_events_actor    ON audit_events(actor_id, created_at DESC);
