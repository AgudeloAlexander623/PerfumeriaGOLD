# Guía de inicio — Perfumes GOLD

> **Estado:** redactado y verificado contra el repositorio (2026-12-13).
> **Alcance:** entorno local para frontend, backend, servicio de seguridad y bases de datos.
> **Relacionados:** [`README.md`](../README.md), [`architecture.md`](architecture.md), [`data-contracts.md`](data-contracts.md), [`testing.md`](testing.md), [`deployment.md`](deployment.md).

---

## 1. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js | ≥ 22 | Backend (gateway, catálogo, pedidos) y frontend. |
| npm | ≥ 10 | Workspaces y dependencias. |
| Python | ≥ 3.12 | `security-service`. |
| PostgreSQL | 16 | Bases `security_db`, `catalog_db` y `orders_db`. |
| Docker + Docker Compose | Reciente | Entorno local completo recomendado. |
| Git | Reciente | Clonar y versionar. |

No se instalan paquetes globales. Todo va en `node_modules` o en un entorno virtual del proyecto.

---

## 2. Estructura mínima

```text
PerfumesPAYDAY/
├── Frontend/                              # React + Vite
├── Backend/                               # gateway, catalog y orders
├── Databases/                             # scripts SQL, seeds y migraciones
├── microservices/security/security-service/
├── docs/
└── .venv/                                 # opcional, local y no versionado
```

---

## 3. Backend (gateway, catálogo y pedidos)

```bash
cd Backend
npm install
cp .env.example .env
```

Genera un par de claves RS256 de desarrollo:

```bash
npm run jwt:keys
```

El comando **imprime** las claves; no escribe el `.env`. Pega `JWT_PUBLIC_KEY` en `Backend/.env` y entrega `JWT_PRIVATE_KEY` al servicio de seguridad. En local también puedes usar `JWT_JWKS_URL` si el servicio de seguridad está corriendo.

Inicia cada servicio en una terminal distinta:

```bash
npm run dev:gateway
npm run dev:catalog
npm run dev:orders
```

| Servicio | Puerto | Health |
|---|---|---|
| Gateway | 3000 | `http://localhost:3000/health` |
| Catálogo | 3001 | `http://localhost:3001/health` |
| Pedidos | 3002 | `http://localhost:3002/health` |

> Catálogo y pedidos necesitan `DATABASE_URL` apuntando a PostgreSQL. El `/health` responde aunque la base no esté lista; las rutas de negocio fallan si faltan tablas o columnas.

---

## 4. Frontend

```bash
cd Frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. Hoy es una **landing page**; todavía no consume la API del gateway.

---

## 5. Servicio de seguridad

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
python scripts/generate_jwt_keys.py
```

Pega `JWT_PRIVATE_KEY` en el `.env` del servicio. Luego:

```bash
uvicorn app.main:create_app --factory --reload --port 8000
```

| Recurso | URL |
|---|---|
| Salud | `http://localhost:8000/health` |
| JWKS | `http://localhost:8000/.well-known/jwks.json` |
| Documentación interactiva | `http://localhost:8000/docs` (solo en desarrollo) |

> Si usas el `.venv` de la raíz, actívalo con `source .venv/bin/activate` y ejecuta `pip install -e '.[dev]'` dentro de `security-service`. Sin las dependencias del proyecto, `pytest` falla por `cryptography` ausente.

---

## 6. PostgreSQL y datos locales

El Compose de la raíz provisiona PostgreSQL 16 y las bases `security_db`, `catalog_db` y `orders_db`. En un volumen nuevo, el entrypoint ejecuta los esquemas, las migraciones 006/007 y los seeds seleccionados. En un volumen existente, PostgreSQL no vuelve a ejecutar esos scripts automáticamente.

Antes de cambiar una base existente, respáldala y valida el archivo:

```bash
set -e
mkdir -p "$HOME/backups/perfumesgold"
backup="$HOME/backups/perfumesgold/catalog_db_pre_migration_$(date +%Y%m%d_%H%M%S).dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d catalog_db -Fc' > "$backup"
pg_restore --list < "$backup" >/dev/null
```

Aplica la migración de catálogo sin borrar ni recrear el volumen:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/migrations/007_catalogo_backend.sql
```

El seed [`002_catalogo.sql`](../Databases/seeds/002_catalogo.sql) usa `ON CONFLICT DO NOTHING`; repetirlo no duplica productos ni presentaciones y no restablece el stock existente:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/seeds/002_catalogo.sql
```

Comprueba los conteos con las consultas de [docker-runbook.md](docker-runbook.md). Para ejecutar PostgreSQL fuera de Compose, crea las tres bases y aplica en orden los scripts de [`Databases/init/`](../Databases/init/), las migraciones requeridas y los seeds.

---

## 7. Docker Compose completo (recomendado)

Ejecuta estos comandos desde la raíz del repositorio. Usa el Compose raíz, no `Backend/docker-compose.yml`, que es una configuración parcial con otro contrato de variables.

```bash
cp .env.example .env
cd Backend && npm install && npm run jwt:keys && cd ..
```

Pega la clave privada de desarrollo generada en `JWT_PRIVATE_KEY` dentro del `.env` raíz y levanta el stack:

```bash
docker compose up --build -d
docker compose ps
```

| Servicio | URL/puerto local | Exposición |
|---|---|---|
| Frontend | `http://localhost:5173` | Host |
| Gateway | `http://localhost:3000` | Host |
| Security / JWKS | `http://localhost:8000` | Host |
| Catálogo | `catalog:3001` | Solo red Docker |
| Pedidos | `orders:3002` | Solo red Docker |
| PostgreSQL | `db:5432` | Solo red Docker |

La guía operativa, las comprobaciones y el procedimiento de actualización de volúmenes existentes están en [docker-runbook.md](docker-runbook.md).

---

## 8. Variables principales

| Variable | Dónde | Para qué |
|---|---|---|
| `PORT` | Backend | Puerto de cada servicio. |
| `JWT_PUBLIC_KEY` | Backend | Validar tokens en local sin JWKS. |
| `JWT_JWKS_URL` | Backend | Obtener la clave pública del servicio de seguridad. |
| `DATABASE_URL` | Catálogo y pedidos | Conexión a su base. |
| `INTERNAL_SERVICE_TOKEN` | Catálogo y pedidos | Rutas internas. |
| `SECURITY_DB_PASSWORD` | Compose | Contraseña de `security_db`. |
| `JWT_PRIVATE_KEY` | Security | Firmar tokens. |
| `DATABASE_URL` | Security | Conexión a `security_db`. |
| `CORS_ORIGINS` | Gateway y security | Orígenes permitidos. |

Los `.env` no se versionan; solo se versionan los `.env.example`.

---

## 9. Verificación rápida

- [ ] `http://localhost:3000/health` responde `ok`.
- [ ] `http://localhost:3001/health` y `http://localhost:3002/health` responden.
- [ ] `http://localhost:8000/health` y `/.well-known/jwks.json` responden.
- [ ] `cd Backend && npm test` pasa.
- [ ] `cd Backend && npm run typecheck` pasa.
- [ ] `cd Frontend && npm run build` pasa.
- [ ] El servicio de seguridad responde en `/docs` solo en desarrollo.

---

## 10. Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `ModuleNotFoundError: cryptography` | Faltan dependencias del servicio | `pip install -e '.[dev]'` dentro de `security-service`. |
| `ECONNREFUSED` a PostgreSQL | Base apagada o URL incorrecta | Revisar `DATABASE_URL` y el contenedor. |
| Puerto ocupado | Otro proceso en 3000–3002 u 8000 | Cambiar `PORT` o detener el proceso. |
| Compose falla al construir `security` | Ruta o configuración incorrecta | Confirmar `context: ./microservices/security/security-service` en el Compose raíz. |
| Token inválido en el gateway | Clave pública distinta | Regenerar claves y alinear `JWT_PUBLIC_KEY`/JWKS. |

---

## 11. Siguientes pasos

- Pruebas y gates: [`testing.md`](testing.md).
- Despliegue y limitaciones: [`deployment.md`](deployment.md).
- Contrato de datos: [`data-contracts.md`](data-contracts.md).
- Contratos de API: [`api/README.md`](api/README.md).

---

**Última actualización:** 2026-12-05
