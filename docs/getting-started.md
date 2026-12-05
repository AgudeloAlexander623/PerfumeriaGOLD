# Guía de inicio — Perfumes GOLD

> **Estado:** redactado y verificado contra el repositorio (2026-12-05).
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
| Docker + Docker Compose | Reciente | Alternativa para `security_db` y despliegue local. |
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

## 6. PostgreSQL

### Opción A — PostgreSQL local

1. Crea las bases y ejecuta los scripts en orden:
   [`Databases/init/001_crear_bases_de_datos.sql`](../Databases/init/001_crear_bases_de_datos.sql),
   [`002_security_db.sql`](../Databases/init/002_security_db.sql),
   [`003_catalog_db.sql`](../Databases/init/003_catalog_db.sql) y
   [`004_orders_db.sql`](../Databases/init/004_orders_db.sql).
2. Carga los seeds: [`001_roles.sql`](../Databases/seeds/001_roles.sql), [`002_catalogo.sql`](../Databases/seeds/002_catalogo.sql) y [`003_permisos.sql`](../Databases/seeds/003_permisos.sql).
3. Aplica los deltas pendientes de [`data-contracts.md`](data-contracts.md) §5 antes de probar checkout real.

### Opción B — Solo `security_db` con Docker Compose

```bash
cd Backend
cp .env.example .env
# Define SECURITY_DB_PASSWORD en .env
docker compose up security-db
```

El compose del backend **solo provisiona `security_db`**. `catalog_db` y `orders_db` deben existir en un PostgreSQL accesible.

---

## 7. Docker Compose completo

```bash
cd Backend
cp .env.example .env
# Define: SECURITY_DB_PASSWORD, JWT_PRIVATE_KEY,
# CATALOG_DATABASE_URL, ORDERS_DATABASE_URL e INTERNAL_SERVICE_TOKEN
docker compose up --build
```

| Servicio | Puerto publicado | Nota |
|---|---|---|
| Gateway | 3000 | Único punto público. |
| Security | Interno 8000 | Sin puerto al host. |
| Catálogo | Interno 3001 | Sin puerto al host. |
| Pedidos | Interno 3002 | Sin puerto al host. |
| `security-db` | Interno 5432 | Volumen `security-db-data`. |

> **Limitación conocida:** el compose usa `context: ../security/security-service`, pero el servicio vive en `microservices/security/security-service`. Mientras esa ruta no se corrija en el código, `docker compose up --build` falla al construir `security`. La corrección es un cambio de infraestructura, no de documentación.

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
| Compose falla al construir `security` | Contexto `../security/...` inexistente | Usar modo local o corregir la ruta en el compose. |
| Token inválido en el gateway | Clave pública distinta | Regenerar claves y alinear `JWT_PUBLIC_KEY`/JWKS. |

---

## 11. Siguientes pasos

- Pruebas y gates: [`testing.md`](testing.md).
- Despliegue y limitaciones: [`deployment.md`](deployment.md).
- Contrato de datos: [`data-contracts.md`](data-contracts.md).
- Contratos de API: [`api/README.md`](api/README.md).

---

**Última actualización:** 2026-12-05
