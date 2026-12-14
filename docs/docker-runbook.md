# Docker runbook (entorno local full stack)

Guía operativa para levantar el stack completo en local (Linux/WSL) con Docker Compose.

> Stack: `frontend` + `gateway` + `catalog` + `orders` + `security` + `postgres` (DBs `security_db`, `catalog_db`, `orders_db`).
> Compose: [`docker-compose.yml`](../docker-compose.yml) (raíz). Variables: [`.env.example`](../.env.example).

## Prerrequisitos

- Docker Engine + Docker Compose v2 (`docker compose version`)
- Node.js >= 22 (solo para generar llaves JWT)
- Puertos libres: `5173` (front), `3000` (gateway), `8000` (security)

## 1) Preparar variables de entorno

```bash
cp .env.example .env
```

Genera llaves JWT de desarrollo y pega `JWT_PRIVATE_KEY` en `.env`:

```bash
cd Backend && npm install && npm run jwt:keys && cd ..
```

Notas:
- No commitees `.env` (está ignorado por git).
- Los servicios Node validan JWT vía JWKS (`JWT_JWKS_URL=http://security:8000/.well-known/jwks.json` dentro de la red Docker).
- Cambia `INTERNAL_SERVICE_TOKEN` si expones el entorno más allá de local.

## 2) Levantar

```bash
docker compose up --build
```

En segundo plano:

```bash
docker compose up --build -d
```

## 3) Verificar

```bash
docker compose ps
curl -s http://localhost:3000/health
curl -s http://localhost:8000/health
curl -s http://localhost:8000/.well-known/jwks.json
```

URLs:
- Frontend: http://localhost:5173
- Gateway: http://localhost:3000
- Security: http://localhost:8000
- JWKS: http://localhost:8000/.well-known/jwks.json

Conexión front ↔ back (por defecto): el frontend consume `VITE_API_URL=http://localhost:3000` (gateway) y el gateway/security permiten origen `CORS_ORIGINS=http://localhost:5173`. Si cambias puertos/orígenes, actualiza ambas variables y reconstruye el frontend (`docker compose build frontend`).

## 4) Logs y diagnóstico

```bash
docker compose logs -f gateway
docker compose logs -f security
docker compose logs -f catalog orders
docker compose logs -f db
```

Recrear un servicio:

```bash
docker compose up --build -d gateway
```

## 5) Detener / reset

Detener (conserva datos):

```bash
docker compose down
```

Reset completo (borra el volumen Postgres y **destruye datos locales**; no usar para aplicar migraciones):

```bash
docker compose down -v
```

## 6) Inicialización de base de datos

En el primer arranque (volumen vacío) `db` ejecuta:
- `infra/docker/initdb/00-init.sh`
- `Databases/init/001-004` (crea `security_db`, `catalog_db`, `orders_db` y esquemas)
- `Databases/migrations/006_orders_codigo_schema.sql` y `007_catalogo_backend.sql` (alinea los esquemas de pedidos y catálogo)
- Seeds: `Databases/seeds/002_catalogo.sql` (y `001/003` si existen/no comentados)

`security` ejecuta `alembic upgrade head` al iniciar (requiere `JWT_PRIVATE_KEY` y `SECURITY_DATABASE_URL` válidos en `.env`).

> El healthcheck de `db` no queda verde hasta comprobar los esquemas migrados y las presentaciones del seed. Así `security`, `catalog` y `orders` no arrancan mientras el entrypoint de PostgreSQL todavía inicializa las bases.
>
> En volúmenes existentes, el entrypoint no vuelve a ejecutarse. No uses `docker compose down -v` para actualizar el esquema: conserva el volumen, respalda la base y aplica explícitamente las migraciones faltantes.

### Actualizar catálogo en un volumen existente

Desde la raíz del repositorio, respalda primero `catalog_db` y valida el dump:

```bash
set -e
mkdir -p "$HOME/backups/perfumesgold"
backup="$HOME/backups/perfumesgold/catalog_db_pre_migration_$(date +%Y%m%d_%H%M%S).dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d catalog_db -Fc' > "$backup"
pg_restore --list < "$backup" >/dev/null
```

Aplica el delta de catálogo y ejecuta el seed. La entrada estándar evita depender de que un contenedor ya creado tenga montado el directorio de migraciones:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/migrations/007_catalogo_backend.sql

docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/seeds/002_catalogo.sql
```

La migración 007 es repetible. El seed usa `ON CONFLICT DO NOTHING`; se puede ejecutar otra vez para verificar que no duplica registros. Comprueba los datos:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d catalog_db -c "SELECT (SELECT count(*) FROM productos) AS productos, (SELECT count(*) FROM presentaciones) AS presentaciones, (SELECT count(*) FROM marcas) AS marcas, (SELECT count(*) FROM familias_olfativas) AS familias;"'
```

Para el seed de demostración se esperan 30 productos, 90 presentaciones, 6 marcas y 6 familias. El stock existente se conserva al repetir el seed.

Valida las rutas públicas del catálogo a través del gateway:

```bash
for endpoint in products brands categories; do
  curl --fail --silent --show-error \
    --output /dev/null --write-out "$endpoint: %{http_code}\n" \
    "http://localhost:3000/api/v1/$endpoint"
done
```

## 8) Compose alternativo (solo backend) — NO mezclar

`Backend/docker-compose.yml` es **parcial/aislado**: levanta `security-db + security + gateway + catalog + orders` (SIN frontend y SIN DBs de catalog/orders). Usa **otro contrato de variables** (`SECURITY_DB_PASSWORD`, y `CATALOG_DATABASE_URL/ORDERS_DATABASE_URL` deben apuntar a DBs ya existentes).

Reglas:
- Usa `Backend/.env` (desde `Backend/.env.example`). **Nunca** reutilices el `.env` raíz aquí.
- Pasa siempre `--env-file Backend/.env` para evitar que Compose tome el `.env` de la raíz.
- No provisiona `catalog_db`/`orders_db` (a diferencia del compose raíz).

```bash
cp Backend/.env.example Backend/.env
# editar Backend/.env (JWT_PRIVATE_KEY, SECURITY_DB_PASSWORD, CATALOG_DATABASE_URL, ORDERS_DATABASE_URL, INTERNAL_SERVICE_TOKEN)
docker compose -f Backend/docker-compose.yml --env-file Backend/.env up --build
```
