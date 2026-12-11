# Servicio de seguridad — Perfumes GOLD

> **Estado:** implementación en curso. Emisor JWT/JWKS, modelo `users`/`sessions`, migraciones y endpoints de autenticación disponibles; faltan contratos OpenAPI y pruebas E2E.
> **Stack:** Python 3.12 + FastAPI + SQLAlchemy async + PostgreSQL.
> **Relacionados:** [`docs/security.md`](../../../docs/security.md), [`docs/architecture.md`](../../../docs/architecture.md), [ADR-0009](../../../docs/adr/0009-sesiones-refresh-cookies.md), [ADR-0010](../../../docs/adr/0010-revocacion-access-tokens.md), [ADR-0011](../../../docs/adr/0011-politica-contrasenas.md).
>
> **Bitácoras:** [`bitacora_alex_security.md`](bitacora_alex_security.md) y [`security-service/docs/Bitacora_Alex.md`](../security-service/docs/Bitacora_Alex.md) son notas de los programadores. **No se editan desde la documentación.**

---

## 1. Propósito

Autenticar usuarios, emitir y rotar tokens JWT RS256, publicar JWKS y servir el perfil de la cuenta. Es el único servicio que conoce `security_db`; el gateway y los demás servicios validan los tokens con la clave pública.

## 2. Tecnologías

| Tecnología | Uso |
|---|---|
| FastAPI | API y documentación interactiva en desarrollo. |
| Pydantic Settings | Configuración por variables de entorno. |
| SQLAlchemy async + asyncpg | Acceso a `security_db`. |
| Alembic | Migraciones versionadas. |
| PyJWT + cryptography | Firma y verificación RS256. |
| Argon2id | Hashing de contraseñas. |

## 3. Estructura

```text
microservices/security/
├── docs/
│   ├── README.md                 # esta ficha
│   └── bitacora_alex_security.md # notas del programador
└── security-service/
    ├── app/
    │   ├── api/routes/           # auth, users, jwks, health
    │   ├── core/                 # configuración y seguridad
    │   ├── db/                   # motor y sesión
    │   ├── domain/               # reglas y errores
    │   ├── models/               # users, sessions
    │   ├── repositories/
    │   ├── schemas/
    │   └── services/             # AuthService
    ├── migrations/versions/
    ├── scripts/generate_jwt_keys.py
    ├── tests/
    ├── Dockerfile
    └── pyproject.toml
```

## 4. Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Estado del servicio. |
| `GET` | `/.well-known/jwks.json` | Clave pública RS256 en formato JWKS. |
| `POST` | `/api/v1/auth/register` | Registro de cliente; responde `201`. |
| `POST` | `/api/v1/auth/login` | Login; devuelve access token y deja refresh en cookie. |
| `POST` | `/api/v1/auth/refresh` | Rota el refresh y devuelve un access token nuevo. |
| `POST` | `/api/v1/auth/logout` | Revoca la sesión actual o todas (`?all=true`). |
| `GET` | `/api/v1/users/me` | Perfil del usuario autenticado. |

Las rutas de autenticación viven en `app/api/routes/auth.py`; el perfil en `users.py`; la salud y JWKS en sus propios módulos.

## 5. Estado real

| Elemento | Estado |
|---|---|
| Emisor JWT RS256 y JWKS | Implementado. |
| Modelo `users`/`sessions` | Implementado. |
| Migraciones | `0001` identidad, `0002` auditoría, `0003` bloqueo de login. |
| Registro, login, refresh, logout y perfil | Implementados en rutas y `AuthService`. |
| Pruebas | Suite disponible; requiere `pip install -e '.[dev]'`. |
| Contrato `security.openapi.yaml` | Pendiente. |
| Pruebas E2E contra PostgreSQL real | Pendiente. |

## 6. Ejecución local

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
python scripts/generate_jwt_keys.py   # genera JWT_PRIVATE_KEY (dev)
# Pega JWT_PRIVATE_KEY en .env y ajusta DATABASE_URL (security_db)
alembic upgrade head                   # crea/actualiza tablas en security_db
uvicorn app.main:create_app --factory --reload --port 8000
```

Requisitos mínimos: `security_db` creada, `DATABASE_URL` válida y `JWT_PRIVATE_KEY` configurada. Verifica:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/.well-known/jwks.json
```

> En Docker Compose (raíz) `security` ejecuta `alembic upgrade head` automáticamente antes de iniciar.

## 7. Pruebas y lint

```bash
cd microservices/security/security-service
source .venv/bin/activate
pip install -e '.[dev]'
ruff check app tests
python -m pytest -q
```

Última cifra reportada en una auditoría previa: **61 passed, 4 skipped**. No se reprodujo en este entorno; si aparece `ModuleNotFoundError: cryptography`, instala las dependencias del proyecto con `pip install -e '.[dev]'`; no uses instalaciones globales. Detalle en [`docs/testing.md`](../../../docs/testing.md) §3.

## 8. Variables principales

| Variable | Para qué |
|---|---|
| `ENVIRONMENT` | `development` o `production`. |
| `PORT` | Puerto del servicio (8000). |
| `DATABASE_URL` | Conexión a `security_db`. |
| `JWT_PRIVATE_KEY` | Firma RS256. |
| `JWT_PUBLIC_KEY` | Verificación; opcional si se deriva. |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Claims esperados. |
| `REFRESH_TTL_DAYS` | Vigencia del refresh. |
| `SESSION_ABSOLUTE_TTL_DAYS` | Vigencia absoluta de la sesión. |
| `LOGIN_MAX_FAILED_ATTEMPTS` | Intentos antes del bloqueo. |
| `CORS_ORIGINS` | Orígenes válidos para CSRF. |

Los `.env` no se versionan. Ver [`security-service/.env.example`](../security-service/.env.example).

## 9. Seguridad

- Contraseñas con Argon2id; nunca en texto plano.
- Refresh en cookie `HttpOnly`; access token de vida corta.
- Validación de `Origin`/`Referer` en refresh y logout.
- Bloqueo temporal tras intentos fallidos.
- JWKS solo publica `kty`, `n`, `e`, `kid`, `alg` y `use`.
- En producción se desactivan `/docs` y `/openapi.json`.
- No se registran tokens, contraseñas ni cuerpos completos.

Detalle de amenazas y controles: [`docs/security.md`](../../../docs/security.md).

## 10. Referencias

- [`docs/getting-started.md`](../../../docs/getting-started.md)
- [`docs/testing.md`](../../../docs/testing.md)
- [`docs/deployment.md`](../../../docs/deployment.md)
- [`docs/architecture.md`](../../../docs/architecture.md) §6
- [ADR-0003](../../../docs/adr/0003-jwt-rs256.md), [ADR-0009](../../../docs/adr/0009-sesiones-refresh-cookies.md), [ADR-0010](../../../docs/adr/0010-revocacion-access-tokens.md), [ADR-0011](../../../docs/adr/0011-politica-contrasenas.md)
- [`security-service/pyproject.toml`](../security-service/pyproject.toml)
- [`security-service/Dockerfile`](../security-service/Dockerfile)

---

**Última actualización:** 2026-12-05
