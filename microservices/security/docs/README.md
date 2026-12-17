# Servicio de seguridad — Perfumes GOLD

> **Ubicación:** `microservices/security/security-service`.
> **Stack:** Python 3.12, FastAPI, SQLAlchemy async, PostgreSQL, Alembic y Argon2id.
> **Referencias:** [ADR-0009](../../../docs/adr/0009-sesiones-refresh-cookies.md),
> [ADR-0010](../../../docs/adr/0010-revocacion-access-tokens.md) y
> [ADR-0011](../../../docs/adr/0011-politica-contrasenas.md).

## Propósito y estructura

El servicio registra cuentas, autentica usuarios, emite JWT RS256, rota sesiones y sirve el
perfil propio. Solo este servicio accede a `security_db`; Gateway y otros servicios validan JWT.

```text
microservices/security/
├── docs/README.md
└── security-service/
    ├── app/
    │   ├── api/routes/       # auth, users, jwks y health
    │   ├── core/             # configuración y JWT
    │   ├── db/               # sesión, modelos y repositorios
    │   ├── domain/           # reglas de usuarios, claves y errores
    │   ├── schemas/          # contratos Pydantic
    │   └── services/         # autenticación, perfil y correo SMTP
    ├── migrations/versions/  # migraciones Alembic 0001-0006
    ├── tests/
    └── pyproject.toml
```

La migración `0006` se conserva para no romper instalaciones que ya recorrieron el historial
Alembic; su tabla OAuth no tiene modelo ni endpoints activos. OAuth no forma parte del servicio.

## Endpoints disponibles

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/health` | Estado del servicio. |
| `GET` | `/.well-known/jwks.json` | Clave pública RS256. |
| `POST` | `/api/v1/auth/register` | Registro de cliente, sin crear sesión. |
| `POST` | `/api/v1/auth/login` | Access token y refresh en cookie HttpOnly. |
| `POST` | `/api/v1/auth/refresh` | Rotación del refresh token. |
| `POST` | `/api/v1/auth/logout` | Revoca sesión actual o todas (`?all=true`). |
| `POST` | `/api/v1/auth/password/change` | Cambio autenticado; revoca sesiones y responde `204`. |
| `POST` | `/api/v1/auth/password/forgot` | Solicita recuperación; responde genéricamente `202`. |
| `POST` | `/api/v1/auth/password/reset` | Consume el token de recuperación de un solo uso. |
| `GET` | `/api/v1/users/me` | Consulta el perfil autenticado. |
| `PATCH` | `/api/v1/users/me` | Edita solo el nombre visible, según CU-06. |

## Reglas y seguridad

- Registro y cambios usan Argon2id y la política de [ADR-0011](../../../docs/adr/0011-politica-contrasenas.md): 12–128 caracteres, sin recortar, sin exigir composición y rechazando claves comunes o iguales a la identidad.
- Cambio de contraseña requiere la actual, rechaza reutilizarla, responde `204` y revoca todas las sesiones.
- Recuperación genera un token de un solo uso; PostgreSQL conserva solo su hash y la expiración es configurable.
- El token se entrega exclusivamente por SMTP con TLS. Nunca se devuelve ni se escribe en logs.
- La respuesta de recuperación no revela si el correo está registrado. Sin SMTP configurado, el endpoint devuelve `503` antes de consultar cuentas.
- `/users/me` solo modifica `name`; campos de identidad y permisos no se aceptan como atributos editables.
- Los refresh tokens solo se guardan como SHA-256, se rotan y viajan en cookie HttpOnly.

## Ejecución local

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
python scripts/generate_jwt_keys.py
alembic upgrade head
uvicorn app.main:create_app --factory --reload --port 8000
```

Configura `DATABASE_URL`, `JWT_PRIVATE_KEY` y las variables SMTP antes de probar recuperación.
En producción, el servicio exige `SMTP_HOST` y `SMTP_FROM_EMAIL`; la conexión usa STARTTLS
por defecto o SMTPS cuando `SMTP_SECURITY=ssl`.

## Administrador inicial

El script `scripts/create_admin.py` crea o actualiza la cuenta administradora de forma
idempotente (rol `admin`, estado `active`) a partir de `ADMIN_EMAIL` y `ADMIN_PASSWORD`:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='frase segura de 12+' \
  python scripts/create_admin.py
```

Variables opcionales: `ADMIN_NAME` (por defecto `Administrador`) y
`ADMIN_RESET_PASSWORD=1` para forzar el cambio de hash. La contraseña debe cumplir la
política de seguridad (mínimo 12 caracteres). En Docker Compose el script se ejecuta al
arrancar `security` cuando ambas variables están definidas; en Render lo hace
`scripts/init_render_db.py` con esas mismas variables de entorno.

## Pruebas y lint

```bash
cd microservices/security/security-service
source .venv/bin/activate
ruff check app tests
python -m pytest -q
```

## Variables principales

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a `security_db`. |
| `JWT_PRIVATE_KEY` | Firma de tokens RS256. |
| `CORS_ORIGINS` | Orígenes aceptados para operaciones con cookies. |
| `LOGIN_MAX_FAILED_ATTEMPTS` / `LOGIN_LOCKOUT_MINUTES` | Bloqueo temporal de login. |
| `PASSWORD_ACTION_MAX_FAILED_ATTEMPTS` / `PASSWORD_ACTION_LOCKOUT_MINUTES` | Bloqueo de cambio/reset. |
| `PASSWORD_RESET_TTL_MINUTES` | Vigencia del token de recuperación. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY` | Servidor y cifrado para entregar recuperación. |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | Credenciales SMTP opcionales, configuradas en pareja. |
| `SMTP_FROM_EMAIL`, `SMTP_TIMEOUT_SECONDS` | Remitente y tiempo máximo de envío. |

Los secretos reales se configuran fuera del repositorio. Usa `.env.example` solo como plantilla.
