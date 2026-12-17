#!/bin/sh
set -eu

echo "[initdb] Creando bases y aplicando esquemas (PerfumesGOLD)..."

# 001 crea las 3 bases (se ejecuta contra la DB por defecto 'postgres')
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/init/001_crear_bases_de_datos.sql

# 002-004 crean tablas; incluyen \connect a su base correspondiente
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/init/002_security_db.sql
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/init/003_catalog_db.sql
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/init/004_orders_db.sql

# Alinea catálogo y pedidos con el contrato que consumen los servicios.
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/migrations/006_orders_codigo_schema.sql
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/migrations/007_catalogo_backend.sql
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/migrations/008_catalog_imagen_text.sql

# Seeds (opcionales). 001/003 están comentados; 002 carga catálogo.
# NOTA: NO ejecutar seeds 004/005 (inventario/calidades): dependen de migraciones
# alternativas incompatibles con el backend actual (catálogo usa presentaciones.stock).
if [ -f /opt/db/seeds/001_roles.sql ]; then
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/seeds/001_roles.sql
fi
if [ -f /opt/db/seeds/002_catalogo.sql ]; then
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/seeds/002_catalogo.sql
fi
if [ -f /opt/db/seeds/003_permisos.sql ]; then
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f /opt/db/seeds/003_permisos.sql
fi

echo "[initdb] Inicialización de bases completada."
