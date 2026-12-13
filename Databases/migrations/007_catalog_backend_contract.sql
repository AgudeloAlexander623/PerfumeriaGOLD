\connect catalog_db

BEGIN;

ALTER TABLE presentaciones
    ADD COLUMN IF NOT EXISTS stock INT;

UPDATE presentaciones
   SET stock = 0
 WHERE stock IS NULL;

ALTER TABLE presentaciones
    ALTER COLUMN stock SET DEFAULT 0,
    ALTER COLUMN stock SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'presentaciones'::regclass
       AND conname = 'presentaciones_stock_check'
  ) THEN
    ALTER TABLE presentaciones
      ADD CONSTRAINT presentaciones_stock_check CHECK (stock >= 0);
  END IF;
END $$;

ALTER TABLE familias_olfativas
    ADD COLUMN IF NOT EXISTS slug VARCHAR(120),
    ADD COLUMN IF NOT EXISTS activa BOOLEAN;

UPDATE familias_olfativas
   SET activa = TRUE
 WHERE activa IS NULL;

ALTER TABLE familias_olfativas
    ALTER COLUMN activa SET DEFAULT TRUE,
    ALTER COLUMN activa SET NOT NULL;

WITH candidates AS (
  SELECT
    id,
    COALESCE(
      NULLIF(BTRIM(slug), ''),
      NULLIF(
        TRIM(BOTH '-' FROM REGEXP_REPLACE(
          TRANSLATE(LOWER(BTRIM(nombre)), 'áéíóúüñ', 'aeiouun'),
          '[^a-z0-9]+',
          '-',
          'g'
        )),
        ''
      ),
      'familia'
    ) AS value
  FROM familias_olfativas
),
ranked AS (
  SELECT id, value, COUNT(*) OVER (PARTITION BY value) AS duplicates
  FROM candidates
)
UPDATE familias_olfativas AS family
   SET slug = CASE
     WHEN ranked.duplicates > 1
       THEN LEFT(ranked.value, 80) || '-' || REPLACE(ranked.id::text, '-', '')
     ELSE ranked.value
   END
  FROM ranked
 WHERE family.id = ranked.id
   AND (
     family.slug IS NULL
     OR BTRIM(family.slug) = ''
     OR ranked.duplicates > 1
   );

ALTER TABLE familias_olfativas
    ALTER COLUMN slug SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'familias_olfativas'::regclass
       AND conname = 'familias_olfativas_slug_key'
  ) THEN
    ALTER TABLE familias_olfativas
      ADD CONSTRAINT familias_olfativas_slug_key UNIQUE (slug);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS audit_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    UUID         NOT NULL,
    action      VARCHAR(50)  NOT NULL,
    entity      VARCHAR(50)  NOT NULL,
    entity_id   UUID         NOT NULL,
    summary     TEXT         NOT NULL,
    ip          INET,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_audit_created_at
    ON audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_catalog_audit_actor
    ON audit_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_catalog_audit_entity
    ON audit_events(entity, entity_id);

COMMIT;
