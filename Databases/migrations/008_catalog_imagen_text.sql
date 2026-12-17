\connect catalog_db

BEGIN;

-- Las imagenes subidas desde el panel administrativo se guardan como data URL
-- base64; VARCHAR(500) no alcanza para ese contenido. Se mantiene el nombre
-- historico de la columna para no romper el contrato del backend.
ALTER TABLE productos
    ALTER COLUMN url_imagen TYPE TEXT;

COMMIT;
