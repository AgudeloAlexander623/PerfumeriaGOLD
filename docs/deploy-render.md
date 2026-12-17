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
  inmutable `sha-<commit>` (el blueprint está fijado a `sha-07aaea0`).

### GHCR

Las imágenes backend las publica `release-ghcr.yml` con los tags `main`, `latest`
y `sha-<7 caracteres del commit>`. `render.yaml` usa el tag inmutable
(`sha-07aaea0` actualmente) para que Render no reutilice una imagen cacheada. El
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
   Debe responder 200 e incluir `"latest"` y `"sha-07aaea0"`.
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

## 6) Orden de despliegue

1. Aplicar el Blueprint y crear `perfumes-db`.
2. Inicializar bases, seeds y migraciones (secciones 3 y 4).
3. Configurar variables de `security` y desplegar.
4. Configurar variables de `catalog` y `orders` y desplegar.
5. Configurar variables de `gateway` y desplegar.
6. Configurar `VITE_API_URL` y desplegar el frontend.
7. Verificar (sección 7).

Las URL `onrender.com` se conocen después de crear cada servicio; por eso el orden
va de security hacia frontend.

## 7) Verificación

```bash
curl -fsS https://<security>.onrender.com/health
curl -fsS https://<security>.onrender.com/.well-known/jwks.json
curl -fsS https://<gateway>.onrender.com/health
curl -fsS https://<gateway>.onrender.com/api/v1/products
curl -fsS https://<frontend>.onrender.com/
```

En el navegador: registro, login, catálogo con productos, carrito y checkout
simulado. Revisar la consola por errores de CORS y los logs de Render.

### Problemas comunes

| Síntoma | Revisar |
|---|---|
| CORS en el navegador | `CORS_ORIGINS` del gateway y de security con la URL exacta del frontend |
| 502 al despertar | Los web free tardan ~1 min en arrancar; reintentar |
| security no arranca | `DATABASE_URL` con `+asyncpg`, `SMTP_HOST` y `SMTP_FROM_EMAIL` definidos |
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

- `render.yaml` fija las imágenes backend al tag inmutable `sha-07aaea0`
  (`scripts/pin_ghcr_tags.py --check` valida que siga alineado con `origin/main`).
  Tras un push a `main` que cambie el backend, ejecuta
  `scripts/pin_ghcr_tags.py`, commitea `render.yaml` y redespliega los servicios
  de imagen en Render (no hay auto-deploy de imágenes).
- Si los paquetes GHCR siguen privados y usas la credencial `ghcr-perfumes`, el
  blueprint debe incluir el bloque `creds` en cada servicio con imagen.
- `docs/deployment.md` mantiene el detalle del entorno local; esta guía es la
  fuente para Render.
