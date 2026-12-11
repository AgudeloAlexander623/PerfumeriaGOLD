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

Reset completo (borra volumen Postgres; **destruye datos locales**):

```bash
docker compose down -v
```

## 6) Inicialización de base de datos

En el primer arranque (volumen vacío) `db` ejecuta:
- `infra/docker/initdb/00-init.sh`
- `Databases/init/001-004` (crea `security_db`, `catalog_db`, `orders_db` y esquemas)
- Seeds: `Databases/seeds/002_catalogo.sql` (y `001/003` si existen/no comentados)

`security` ejecuta `alembic upgrade head` al iniciar (requiere `JWT_PRIVATE_KEY` y `SECURITY_DATABASE_URL` válidos en `.env`).

> Importante: los esquemas init actuales pueden no incluir todos los deltas que espera el backend (ver `docs/data-contracts.md` y `Databases/migrations/`). Para orders existe `Databases/migrations/006_orders_codigo_schema.sql` para DBs existentes; el init `004_orders_db.sql` ya está alineado para DB fresca. Si un endpoint falla por columna/tabla faltante, aplicar la migración correspondiente antes de reintentar.

## 7) Compose alternativo (solo backend) — NO mezclar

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
