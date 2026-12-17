\connect catalog_db

BEGIN;

ALTER TABLE presentaciones
    ADD COLUMN IF NOT EXISTS stock INT NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE conname = 'presentaciones_stock_check'
           AND conrelid = 'presentaciones'::regclass
    ) THEN
        ALTER TABLE presentaciones
            ADD CONSTRAINT presentaciones_stock_check CHECK (stock >= 0);
    END IF;
END $$;

ALTER TABLE familias_olfativas
    ADD COLUMN IF NOT EXISTS slug VARCHAR(120);
ALTER TABLE familias_olfativas
    ADD COLUMN IF NOT EXISTS activa BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE familias_olfativas
   SET slug = trim(both '-' FROM regexp_replace(
       lower(translate(nombre, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')),
       '[^a-z0-9]+',
       '-',
       'g'
   ))
 WHERE slug IS NULL OR btrim(slug) = '';

ALTER TABLE familias_olfativas ALTER COLUMN slug SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE conname = 'familias_olfativas_slug_key'
           AND conrelid = 'familias_olfativas'::regclass
    ) THEN
        ALTER TABLE familias_olfativas
            ADD CONSTRAINT familias_olfativas_slug_key UNIQUE (slug);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS audit_events (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id   UUID         NOT NULL,
    action     VARCHAR(80)  NOT NULL,
    entity     VARCHAR(40)  NOT NULL,
    entity_id  UUID         NOT NULL,
    summary    TEXT         NOT NULL,
    ip         VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_audit_events_created
    ON audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_catalog_audit_events_actor
    ON audit_events(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_catalog_audit_events_entity
    ON audit_events(entity, entity_id, created_at DESC);

COMMIT;
