-- =====================================================
-- security_db: esquema legado (comentado) y auditoría unificada
-- =====================================================
\connect security_db;

-- NOTA (P1): el bloque siguiente creaba una segunda identidad (usuarios) con
-- roles cliente/manager/admin. Se comenta y no se elimina para documentar el
-- conflicto con users/sessions (Alembic), que causaba cuentas duplicadas y 403.
-- CREATE TABLE usuarios (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     correo VARCHAR(255) UNIQUE NOT NULL UNIQUE,
--     hash_contraseña VARCHAR(255) NOT NULL,
--     nombre_completo VARCHAR(150) NOT NULL,
--     telefono VARCHAR(20),
--     activo BOOLEAN NOT NULL DEFAULT TRUE,
--     creado_en TIMESTAMP NOT NULL DEFAULT now(),
--     actualizado_en TIMESTAMP NOT NULL DEFAULT now()
-- );

-- NOTA (P1): roles y usuario_roles son redundantes; users.role ya guarda el
-- rol con CHECK (customer, admin). Se comentan para evitar dos fuentes de verdad.
-- CREATE TABLE roles (
--     id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     nombre  VARCHAR(50) NOT NULL UNIQUE
-- );

-- CREATE TABLE usuario_roles (
--     usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
--     rol_id      UUID NOT NULL REFERENCES roles(id)    ON DELETE CASCADE,
--     PRIMARY KEY (usuario_id, rol_id)
-- );

-- NOTA (P1): tokens_refresco fue sustituido por sessions en Alembic. Se comenta
-- porque duplicaba el ciclo de refresh y rompía la rotación descrita en ADR-0009.
-- CREATE TABLE tokens_refresco (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
--     hash_token VARCHAR(255) NOT NULL UNIQUE,
--     expira_en TIMESTAMPTZ NOT NULL,
--     revocado_en TIMESTAMPTZ,
--     creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
-- );

-- NOTA (P1): registros_auditoria se movió a la migración 0002 y referencia
-- users.id. Se comenta para que el init SQL no dependa del orden de ejecución
-- entre Alembic y los scripts SQL.
-- CREATE TABLE registros_auditoria (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     admin_usuario_id UUID NOT NULL REFERENCES usuarios(id),
--     accion VARCHAR(100) NOT NULL,
--     tipo_entidad VARCHAR(100) NOT NULL,
--     entidad_id UUID,
--     detalles JSONB,
--     creado_en TIMESTAMP NOT NULL DEFAULT now()
-- );

-- NOTA (P1): índice legado de tokens_refresco; se comenta junto a su tabla.
-- CREATE INDEX idx_tokens_refresco_usuario ON tokens_refresco(usuario_id);
-- CREATE INDEX idx_auditoria_admin ON registros_auditoria(admin_usuario_id);
