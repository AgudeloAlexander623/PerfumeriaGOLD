\connect catalog_db

-- =====================================================
-- Integra las imágenes estáticas del catálogo servidas por el frontend
-- desde /images/<marca>/<producto>.jpeg (archivos en Frontend/public/images).
-- Idempotente: se puede aplicar sobre bases catalog_db existentes.
-- =====================================================
BEGIN;

WITH mapa(marca_slug, producto_slug) AS (VALUES
    ('casa-nebula',       'alba-dorada'),
    ('casa-nebula',       'brisa-marina'),
    ('casa-nebula',       'jardin-secreto'),
    ('casa-nebula',       'madera-noble'),
    ('casa-nebula',       'ambar-lunar'),
    ('atelier-brumar',    'cedro-ahumado'),
    ('atelier-brumar',    'limon-sereno'),
    ('atelier-brumar',    'niebla-fresca'),
    ('atelier-brumar',    'rosa-eterna'),
    ('atelier-brumar',    'vainilla-nocturna'),
    ('maison-alcor',      'especia-real'),
    ('maison-alcor',      'flor-de-luna'),
    ('maison-alcor',      'hierba-alta'),
    ('maison-alcor',      'pomelo-rosado'),
    ('maison-alcor',      'roble-intenso'),
    ('essencia-valdor',   'incienso-oro'),
    ('essencia-valdor',   'lavanda-plena'),
    ('essencia-valdor',   'oceano-claro'),
    ('essencia-valdor',   'peonia-blanca'),
    ('essencia-valdor',   'sandalo-calido'),
    ('perfumeria-orvano', 'jazmin-nocturno'),
    ('perfumeria-orvano', 'ambar-oscuro'),
    ('perfumeria-orvano', 'naranja-amarga'),
    ('perfumeria-orvano', 'salvia-montana'),
    ('perfumeria-orvano', 'vetiver-gris'),
    ('aromas-lumbre',     'azahar-dulce'),
    ('aromas-lumbre',     'bosque-hondo'),
    ('aromas-lumbre',     'brisa-de-menta'),
    ('aromas-lumbre',     'cacao-suave'),
    ('aromas-lumbre',     'gota-de-rocio')
)
UPDATE productos p
   SET url_imagen = '/images/' || m.marca_slug || '/' || m.producto_slug || '.jpeg',
       actualizado_en = now()
  FROM mapa m
  JOIN marcas b ON b.slug = m.marca_slug
 WHERE p.marca_id = b.id
   AND p.slug = m.producto_slug;

COMMIT;
