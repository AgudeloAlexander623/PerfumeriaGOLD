# Despliegue en Render — Opción A ($0)

> Evidencia req. 8. El blueprint del repo es [`render.yaml`](../render.yaml).
> Esta guía describe la **Opción A**: demo académica sin costo. Los servicios
> privados y las bases pagas quedan documentados al final como alternativa.

## 1) Estrategia

| Componente | Tipo Render | Plan | Consumo |
|---|---|---|---|
| `perfumes-frontend` | static site | free | No consume horas de instancia |
| `perfumes-gateway` | web | free | Se apaga a los 15 min sin tráfico |
| `perfumes-security` | web | free | Se apaga a los 15 min sin tráfico |
| `perfumes-catalog` | web | free | Se apaga a los 15 min sin tráfico |
| `perfumes-orders` | web | free | Se apaga a los 15 min sin tráfico |
| `perfumes-db` | Postgres | free | 1 instancia; expira a los 30 días |

**Por qué así:** Render no ofrece plan free para servicios privados (`pserv`) ni
permite más de una base free activa por workspace. Por eso `catalog` y `orders`
quedan como web free protegidos con `x-internal-token`, y las tres bases lógicas
viven en una sola instancia.

**Limitaciones que hay que aceptar:**

- 750 horas de instancia al mes por workspace; si se agotan, Render suspende los
  servicios web free hasta el mes siguiente.
- La base free expira a los 30 días. Se puede actualizar a un plan pago sin perder
  datos (hay 14 días de gracia).
- Los web free no reciben tráfico por red privada: por eso `catalog` y `orders` se
  consumen por URL pública con token.
- Los web free no pueden enviar correo por los puertos 25/465/587.

## 2) Prerrequisitos

- Cuenta de Render conectada al repositorio.
- Acceso a GHCR (paquetes públicos) **o** una credencial de registry en Render.
- `psql`, `alembic` y acceso a la URL **externa** de la base desde tu máquina.
- Las imágenes ya publicadas por `.github/workflows/release-ghcr.yml` con el tag
  inmutable `sha-<commit>` (el blueprint está fijado a `sha-ce453ac`).

### GHCR

Las imágenes backend las publica `release-ghcr.yml` con los tags `main`, `latest`
y `sha-<7 caracteres del commit>`. `render.yaml` usa el tag inmutable
(`sha-ce453ac` actualmente) para que Render no reutilice una imagen cacheada. El
frontend no usa imagen GHCR: es un static site que Render construye desde el repo.

Los paquetes nacen privados (`ghcr.io/v2/.../tags/list` responde 401). Elige una
opción antes de aplicar el Blueprint:

1. **Hacer los 5 paquetes públicos (más simple, sin credenciales en Render):**
   GitHub → tu perfil → **Packages** → cada `perfumes-*` → **Package settings**
   → **Change visibility** → **Public** (confirmar el nombre). Repetir para
   `perfumes-security`, `perfumes-catalog`, `perfumes-orders`, `perfumes-gateway`
   y `perfumes-frontend`. Verificar acceso anónimo:
   ```bash
   curl -fsS https://ghcr.io/v2/agudeloalexander623/perfumes-gateway/tags/list
   ```
   Debe responder 200 e incluir `"latest"` y `"sha-ce453ac"`.
2. **Mantenerlos privados:** Render → **Account Settings → Registry Credentials
   → Add credential**, registry GHCR (`ghcr.io`), usuario de GitHub y un PAT
   clásico con `read:packages`. Luego descomenta en `render.yaml` el bloque
   `creds` (`fromRegistryCreds: name: ghcr-perfumes`) de los 4 servicios con
   imagen.

### Actualizar la imagen tras un push a `main`

`release-ghcr.yml` publica un tag `sha-<nuevo commit>` nuevo. Para que Render use
ese commit:

```bash
scripts/pin_ghcr_tags.py          # actualiza render.yaml a sha-<origin/main>
git add render.yaml && git commit -m "chore(render): fijar imágenes GHCR"
git push
```

Luego re-aplica el Blueprint o redespliega los servicios de imagen en Render
(Render no redespliega solo al cambiar el tag de una imagen).

## 3) Crear la base y sus tres bases lógicas

Aplicar el Blueprint crea la instancia `perfumes-db`. Después, desde tu máquina,
usa la **External Database URL** de Render (incluye `?sslmode=require`; si ya trae
query string, agrega `&sslmode=require`).

```bash
export PGURL='postgresql://USUARIO:PASSWORD@HOST_EXTERNO:5432/postgres?sslmode=require'

# Crea security_db, catalog_db y orders_db
psql "$PGURL" -f Databases/init/001_crear_bases_de_datos.sql

# Esquemas de catálogo y pedidos
psql "$PGURL" -f Databases/init/003_catalog_db.sql
psql "$PGURL" -f Databases/init/004_orders_db.sql
psql "$PGURL" -f Databases/migrations/006_orders_codigo_schema.sql
psql "$PGURL" -f Databases/migrations/007_catalogo_backend.sql

# Seed del catálogo (30 productos / 900 unidades)
psql "$PGURL" -f Databases/seeds/002_catalogo.sql
```

Si `CREATE DATABASE` falla por permisos, usa una instancia paga por servicio
(ver sección 8) o crea las bases desde un usuario con privilegios.

## 4) Migraciones de security

El esquema de `security_db` lo administra Alembic (no ejecutes
`Databases/init/002_security_db.sql`). Desde tu máquina:

```bash
cd microservices/security/security-service
DATABASE_URL='postgresql+asyncpg://USUARIO:PASSWORD@HOST_EXTERNO:5432/security_db?ssl=require' \
  alembic upgrade head
```

Luego carga los roles:

```bash
export SECURL='postgresql://USUARIO:PASSWORD@HOST_EXTERNO:5432/security_db?sslmode=require'
psql "$SECURL" -f Databases/seeds/001_roles.sql
```

> Si la contraseña tiene caracteres especiales, codifícalos en la URL
> (`@` → `%40`, `#` → `%23`, etc.).

## 5) Variables y secretos

### Generar secretos y `.env` por servicio

No pegues secretos en el repositorio. El script
[`scripts/generate_render_secrets.py`](../scripts/generate_render_secrets.py)
crea un par de claves JWT RSA 2048, su `kid` y un `INTERNAL_SERVICE_TOKEN`
aleatorio **una sola vez** (los reutiliza en ejecuciones posteriores) y escribe
un archivo `.env` por servicio en `.render-secrets/` (carpeta ignorada por git,
permisos `600`):

```bash
# Requiere .render-db-url de la Fase 1 (o pasar --database-url)
python3 scripts/generate_render_secrets.py \
  --smtp-host smtp.<proveedor> --smtp-from no-reply@<tu-dominio> \
  --smtp-username <usuario> --smtp-password '<password>'

# Comprueba que no falte nada (exit 0 = listo)
python3 scripts/generate_render_secrets.py --check
```

- Salida: `.render-secrets/security.env`, `catalog.env`, `orders.env`,
  `gateway.env` y `frontend.env`, con las variables `sync: false` listas para
  pegar en cada servicio de Render.
- `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY` son el PEM en base64 (una sola línea).
  `INTERNAL_SERVICE_TOKEN` es el mismo en gateway, catalog y orders (≥16
  caracteres) y `JWT_KEY_ID` identifica la clave en el JWKS.
- `--rotate` regenera el par JWT y el token interno (invalida sesiones activas).
- `DATABASE_URL` se deriva de `.render-db-url`: security usa
  `postgresql+asyncpg://.../security_db?ssl=require`; catalog y orders usan
  `postgresql://.../<base>?sslmode=require` (no cambies el esquema de cada uno).
- Las URLs por defecto son `https://perfumes-<servicio>.onrender.com`. Si Render
  asigna otras, pásalas con `--security-url`, `--catalog-url`, `--orders-url`,
  `--gateway-url` y `--frontend-url`, y vuelve a ejecutar el script.
- `SMTP_HOST` y `SMTP_FROM_EMAIL` son obligatorios en producción (el validador
  impide arrancar sin ellos). El plan free bloquea los puertos 25/465/587: el
  script fija `SMTP_PORT=2525` y `SMTP_SECURITY=starttls`; usa un proveedor que
  soporte SMTP en 2525 con STARTTLS. Si exige autenticación, define
  `SMTP_USERNAME` y `SMTP_PASSWORD` juntos (si no, deja ambos vacíos).

Cargar en Render (los `sync: false` se piden al aplicar el Blueprint):

### security
- `DATABASE_URL`: `postgresql+asyncpg://.../security_db?ssl=require`
- `JWT_PRIVATE_KEY` (**secreto**, PEM o base64)
- `JWT_PUBLIC_KEY` (opcional), `JWT_KEY_ID`
- `JWT_ISSUER=perfumesgold-security`, `JWT_AUDIENCE=perfumesgold-api`
- `CORS_ORIGINS=https://<frontend>.onrender.com` (sin barra final)
- `SMTP_HOST`, `SMTP_FROM_EMAIL` (**obligatorios** en producción)
- `SMTP_PORT=2525` (el plan free bloquea 587)
- `SMTP_USERNAME` y `SMTP_PASSWORD` (opcionales, juntos)
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (opcionales; si ambos están definidos, `init_render_db.py` crea/actualiza la cuenta admin con rol `admin`; `ADMIN_NAME` y `ADMIN_RESET_PASSWORD=1` también se aceptan)

### catalog
- `DATABASE_URL`: `postgresql://.../catalog_db?sslmode=require`
- `INTERNAL_SERVICE_TOKEN` (**secreto**, mismo en gateway/catalog/orders, ≥16 caracteres)
- `JWT_JWKS_URL=https://<security>.onrender.com/.well-known/jwks.json`

### orders
- `DATABASE_URL`: `postgresql://.../orders_db?sslmode=require`
- `INTERNAL_SERVICE_TOKEN`
- `CATALOG_SERVICE_URL=https://<catalog>.onrender.com`
- `JWT_JWKS_URL`

### gateway
- `CATALOG_SERVICE_URL=https://<catalog>.onrender.com`
- `ORDERS_SERVICE_URL=https://<orders>.onrender.com`
- `SECURITY_SERVICE_URL=https://<security>.onrender.com`
- `CORS_ORIGINS=https://<frontend>.onrender.com` (**obligatorio**; el default es localhost)
- `INTERNAL_SERVICE_TOKEN`
- `JWT_JWKS_URL`

### frontend
- `VITE_API_URL=https://<gateway>.onrender.com` (**build-time**; cambiarla exige
  volver a construir el static site).

## 6) Despliegue paso a paso (Fase 4)

> Prerrequisitos: GHCR público o credencial configurada (sección 2), y
> `python3 scripts/check_render_readiness.py` sin pendientes ni errores (valida
> blueprint, imágenes, secretos, base, GHCR y artefactos). El Blueprint crea
> 1 Postgres (`perfumes-db`) y 5 servicios (4 web free + 1 static site).

1. **Aplicar el Blueprint.** Render → **New → Blueprint** → selecciona el
   repositorio y la rama `main` (`render.yaml`). Render pide los valores
   `sync: false`; si aún no tienes la URL de la base o las URLs reales de los
   servicios, puedes dejarlos pendientes o con un valor temporal: los primeros
   deploys pueden fallar hasta completar los pasos 2–3.
2. **Obtener URL de la base y servicio.** En el dashboard de `perfumes-db`,
   copia la **External Database URL** en `.render-db-url`. Anota la URL real de
   cada servicio (`https://<nombre>.onrender.com`); si alguna no coincide con
   `https://perfumes-<servicio>.onrender.com`, pásala al generador con
   `--security-url`, `--catalog-url`, `--orders-url`, `--gateway-url` o
   `--frontend-url` (sección 5).
3. **Inicializar la base y regenerar secretos.**
   ```bash
   python3 scripts/init_render_db.py            # Fase 1: bases, esquemas, seeds, Alembic
   python3 scripts/generate_render_secrets.py   # Fase 3: deriva DATABASE_URL y URLs reales
   python3 scripts/generate_render_secrets.py --check   # debe salir OK
   ```
4. **Security.** Carga `.render-secrets/security.env` en `perfumes-security`
   (variables `sync: false`), guarda y espera el deploy. Si no arranca, revisa
   logs (claves, `DATABASE_URL` con `+asyncpg`, SMTP). Comprueba:
   ```bash
   curl -fsS https://<security>.onrender.com/health
   curl -fsS https://<security>.onrender.com/.well-known/jwks.json
   ```
5. **Catalog y orders.** Carga `catalog.env` en `perfumes-catalog` y `orders.env`
   en `perfumes-orders`; guarda y espera ambos deploys. Comprueba sus `/health`.
6. **Gateway.** Carga `gateway.env` en `perfumes-gateway` (las URLs internas
   deben ser las reales y `CORS_ORIGINS` la URL exacta del frontend, sin barra
   final); guarda y espera el deploy. Comprueba `/health` y `/api/v1/products`.
7. **Frontend.** Carga `frontend.env` en `perfumes-frontend` (`VITE_API_URL` es
   de build) y guarda. Render reconstruye el static site; si no lo hace, usa
   **Manual Deploy → Clear build cache & deploy**. Abre `/` en el navegador y
   prueba registro, login, catálogo, carrito y checkout simulado.
8. **Verificación y evidencia.** Ejecuta el verificador de la sección 7 y
   completa el registro de [`render-evidence.md`](render-evidence.md).

**Notas de orden y redeploy:**
- `DATABASE_URL` solo se puede construir cuando existe la base; las URLs de
  servicios solo cuando existen los servicios. Por eso el generador se vuelve a
  ejecutar en el paso 3 y se actualizan las variables en Render.
- Render no redespliega solo al cambiar el tag de imagen (`sha-...`): tras
  actualizar la imagen o el Blueprint usa **Manual Deploy** en cada servicio de
  imagen.
- Guardar variables de entorno suele disparar un redeploy; si no ocurre, lanza
  **Manual Deploy**.

## 7) Verificación

Verificación automática (lee URLs y `kid` de `.render-secrets/state.json`; los
flags `--security-url`, `--catalog-url`, `--orders-url`, `--gateway-url` y
`--frontend-url` los sobrescriben):

```bash
scripts/verify_render_deploy.py
scripts/verify_render_deploy.py --expect-products 30 --timeout 30 --retries 3
```

Comprueba 11 puntos sin escribir datos: `/health` de security, catalog, orders y
gateway; JWKS y que el `kid` coincida con el configurado; catálogo con productos
a través del gateway; `/internal/*` de catalog protegido (403 sin token);
`/api/v1/cart` protegido (401 sin token); CORS del gateway para el origen del
frontend; y `/` + fallback SPA `/login` del frontend. Reintenta ante cold start
(502/503/504) de los web free.

Comprobaciones manuales:

```bash
curl -fsS https://<security>.onrender.com/health
curl -fsS https://<security>.onrender.com/.well-known/jwks.json
curl -fsS https://<gateway>.onrender.com/health
curl -fsS "https://<gateway>.onrender.com/api/v1/products?pageSize=100"
curl -fsS https://<frontend>.onrender.com/
```

En el navegador: registro, login, catálogo con productos, carrito y checkout
simulado. Revisar la consola por errores de CORS y los logs de Render.

### Problemas comunes

| Síntoma | Revisar |
|---|---|
| CORS en el navegador | `CORS_ORIGINS` del gateway y de security con la URL exacta del frontend |
| 502 al despertar | Los web free tardan ~1 min en arrancar; reintentar |
| security no arranca | `DATABASE_URL` con `+asyncpg`, `SMTP_HOST`/`SMTP_FROM_EMAIL` definidos y `SMTP_USERNAME`/`SMTP_PASSWORD` ambos o ninguno |
| Imagen no se actualiza | Redesplegar manualmente; Render no auto-despliega imágenes |
| Catálogo vacío | Seeds no aplicados o `DATABASE_URL` apuntando a otra base |
| La base dejó de responder | Expiró a los 30 días; actualizar a plan pago |

## 8) Alternativa de pago

Si se requiere privacidad real y estabilidad:

- `catalog` y `orders` como `pserv` con plan `0.5c-512mb`.
- Tres Postgres con plan `0.1c-256mb` (o una instancia paga con tres bases).
- `preDeployCommand` en security para `alembic upgrade head`.
- Beneficios: sin spin-down, sin límite de 750 h, sin expiración de base y
  servicios internos no expuestos a Internet.

## 9) Notas de mantenimiento

- `render.yaml` fija las imágenes backend al tag inmutable `sha-ce453ac`
  (`scripts/pin_ghcr_tags.py --check` valida que siga alineado con `origin/main`).
  Tras un push a `main` que cambie el backend, ejecuta
  `scripts/pin_ghcr_tags.py`, commitea `render.yaml` y redespliega los servicios
  de imagen en Render (no hay auto-deploy de imágenes).
- Si los paquetes GHCR siguen privados y usas la credencial `ghcr-perfumes`, el
  blueprint debe incluir el bloque `creds` en cada servicio con imagen.
- Los secretos de Render viven solo en `.render-secrets/` (ignorado por git) y
  en el dashboard de Render; `scripts/generate_render_secrets.py --check`
  valida que estén completos y que los `.env` estén al día.
- `docs/deployment.md` mantiene el detalle del entorno local; esta guía es la
  fuente para Render.

## 10) Cierre y evidencias (Fase 5)

- [`docs/render-evidence.md`](render-evidence.md) — estado por fase del requisito
  8 / I-01, checklist de cierre y registro de evidencia (pendiente de aplicar el
  Blueprint en Render).
- `scripts/check_render_readiness.py` — chequeo previo integral.
- `scripts/verify_render_deploy.py` — verificación de la URL pública (11 puntos).

Antes de aplicar el Blueprint y después de cargar base/SMTP/GHCR:

```bash
python3 scripts/check_render_readiness.py
scripts/verify_render_deploy.py --timeout 30 --retries 3
```

- `check_render_readiness.py` valida en local: Opción A del blueprint
  (`render.yaml`), tags GHCR inmutables y alineados con el backend, claves JWT,
  token interno, `SMTP_*`, `.render-db-url`, acceso anónimo a GHCR (o credencial
  declarada) y artefactos. Sale con código 1 mientras haya pendientes y 2 si hay
  errores (`--allow-pending` permite ignorar temporalmente los pendientes
  externos).
- `verify_render_deploy.py` comprueba la URL pública desplegada (11 puntos).
- El registro de evidencia del requisito 8 / I-01, con checklist y campos a
  completar tras el despliegue, vive en
  [`render-evidence.md`](render-evidence.md).
