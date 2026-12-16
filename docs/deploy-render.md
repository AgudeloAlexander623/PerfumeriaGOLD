# Despliegue en Render (Render Blueprint)

> Evidencia req. 8. El blueprint del repo es [`render.yaml`](../render.yaml).

## 1) Estrategia de despliegue (imágenes GHCR)

La estrategia recomendada (alineada al req. 7, CD a GHCR) es:

1. GitHub Actions (`.github/workflows/release-ghcr.yml`) construye y publica imágenes en GHCR al hacer push a `main`/tag:
   - `ghcr.io/<owner-lowercase>/perfumes-gateway:<sha|tag>`
   - `ghcr.io/<owner-lowercase>/perfumes-catalog:<sha|tag>`
   - `ghcr.io/<owner-lowercase>/perfumes-orders:<sha|tag>`
   - `ghcr.io/<owner-lowercase>/perfumes-security:<sha|tag>`
   - `ghcr.io/<owner-lowercase>/perfumes-frontend:<sha|tag>`
2. Render despliega esas imágenes (`runtime: image` en `render.yaml`).

### Notas importantes
- Reemplaza `OWNER` en `render.yaml` por el owner real en minúsculas (GHCR exige minúsculas).
- Si los paquetes GHCR son **públicos**, Render puede hacer pull sin credenciales.
- Si son **privados**, configura en Render una credencial de registry (GHCR, usuario GitHub, token con permiso `read:packages`).
- **Frontend (Vite):** `VITE_API_URL` es una variable de **build-time** (se hornea en el bundle). La imagen `perfumes-frontend` debe construirse con `--build-arg VITE_API_URL=https://<tu-gateway>.onrender.com` (el workflow de release ya la recibe). Por eso no basta con cambiar una env var en runtime del contenedor.
- **Alternativa** (también soportada): Render construye desde el repo (`runtime: docker`, `dockerfilePath`/`dockerContext`). Útil si no se usan imágenes GHCR; requiere definir `VITE_API_URL` como env de build para el frontend.

## 2) Servicios definidos en `render.yaml`

| Servicio | Tipo Render | Puerto | Imagen GHCR | Health |
|---|---|---:|---|---|
| perfumes-security | web | 8000 | `perfumes-security` | `/health` |
| perfumes-gateway | web | 3000 | `perfumes-gateway` | `/health` |
| perfumes-catalog | private service | 3001 | `perfumes-catalog` | (interno) |
| perfumes-orders | private service | 3002 | `perfumes-orders` | (interno) |
| perfumes-frontend | web (Nginx) | 80 | `perfumes-frontend` | `/` |

Bases de datos (Render Postgres): `perfumes-security-db`, `perfumes-catalog-db`, `perfumes-orders-db`.

## 3) Variables de entorno / secretos

Configurar en Render (los marcados `sync: false` no van en el repo):

### security
- `DATABASE_URL` (fromDatabase `perfumes-security-db`). Nota: security usa SQLAlchemy async (`postgresql+asyncpg://...`); si Render entrega `postgres://...` ajustar el esquema.
- `JWT_PRIVATE_KEY` (**secreto**, PEM RS256)
- `JWT_PUBLIC_KEY` (PEM)
- `JWT_KEY_ID` (ej. `ppd-1`)
- `JWT_ISSUER=perfumesgold-security`
- `JWT_AUDIENCE=perfumesgold-api`
- `CORS_ORIGINS=https://<frontend>.onrender.com`
- `SMTP_HOST` y `SMTP_FROM_EMAIL` (**obligatorios** en producción: `production_requires_smtp` rechaza el arranque sin ellos).
- `SMTP_USERNAME` y `SMTP_PASSWORD` (opcionales, pero deben configurarse juntos).

### gateway
- `SERVICE=gateway`, `PORT=3000`
- `CATALOG_SERVICE_URL=http://perfumes-catalog:3001` (privado)
- `ORDERS_SERVICE_URL=http://perfumes-orders:3002` (privado)
- `SECURITY_SERVICE_URL=https://<security>.onrender.com`
- `INTERNAL_SERVICE_TOKEN` (**secreto**, mismo valor en gateway/catalog/orders)
- `JWT_JWKS_URL=https://<security>.onrender.com/.well-known/jwks.json`
- `JWT_ISSUER`, `JWT_AUDIENCE`

### catalog
- `SERVICE=catalog`, `PORT=3001`
- `DATABASE_URL` (fromDatabase `perfumes-catalog-db`)
- `INTERNAL_SERVICE_TOKEN` (**secreto**)
- `JWT_JWKS_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`

### orders
- `SERVICE=orders`, `PORT=3002`
- `DATABASE_URL` (fromDatabase `perfumes-orders-db`)
- `INTERNAL_SERVICE_TOKEN` (**secreto**)
- `CATALOG_SERVICE_URL=http://perfumes-catalog:3001`
- `JWT_JWKS_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`

### frontend
- `VITE_API_URL=https://<gateway>.onrender.com` (build-time; debe quedar en la imagen)

## 4) Orden de despliegue

1. Crear DBs.
2. Desplegar `perfumes-security` y ejecutar migraciones (`alembic upgrade head`) antes de tráfico.
3. Desplegar `perfumes-catalog` y `perfumes-orders`.
4. Desplegar `perfumes-gateway`.
5. Desplegar `perfumes-frontend` (imagen construida con la URL pública del gateway).

## 5) Migraciones (security)

El contenedor de security no ejecuta migraciones automáticamente. Ejecutar una vez por deploy con cambio de esquema:

```bash
alembic upgrade head
```

En Render se puede configurar como *pre-deploy command* / job manual usando la misma imagen y `DATABASE_URL`.

## 6) Despliegue manual (alternativa)

Si no se usa Blueprint, crear en Render los mismos servicios/DBs manualmente con los valores anteriores. `render.yaml` queda como evidencia/versionado de la configuración.
