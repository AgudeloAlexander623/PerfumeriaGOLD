# Despliegue — Perfumes GOLD

> **Estado:** actualizado (2026-12-16). Describe el Compose local canónico, CI/CD, el Blueprint de Render (Opción A) y el checklist previo a la demo.
> **Alcance:** Docker Compose local, variables, secretos, bases de datos y despliegue en Render.
> **Relacionados:** [`getting-started.md`](getting-started.md), [`architecture.md`](architecture.md), [`security.md`](security.md), [`automation.md`](automation.md).

---

## 1. Entornos

| Entorno | Uso | Estado |
|---|---|---|
| Local sin Docker | Desarrollo diario con Node, Python y PostgreSQL local. | Disponible |
| Docker Compose | Levantar frontend, gateway, servicios y las tres bases. | Disponible para desarrollo local |
| Demo / producción | Render con el Blueprint [`render.yaml`](../render.yaml) (Opción A: frontend estático, servicios web free y una base free). | Blueprint, scripts y runbook listos; pendiente aplicar en Render, cargar base/SMTP y verificar la URL pública |

El stack puede verificarse localmente; la beta no cumple el criterio I-01 hasta que exista una URL pública HTTPS. La guía paso a paso está en [`deploy-render.md`](deploy-render.md).

---

## 2. Componentes desplegables

| Componente | Imagen / build | Puerto | Expuesto |
|---|---|---|---|
| `gateway` | `Backend/Dockerfile` con `SERVICE=gateway` | 3000 | Sí, punto de entrada público |
| `catalog` | `Backend/Dockerfile` con `SERVICE=catalog` | 3001 | No; red privada `app` |
| `orders` | `Backend/Dockerfile` con `SERVICE=orders` | 3002 | No; red privada `app` |
| `security` | `microservices/security/security-service/Dockerfile` | 8000 | Mapeado al host para desarrollo; no publicar en producción |
| PostgreSQL | `postgres:16-alpine` | 5432 | No, red privada `app` |
| Frontend | `Frontend/Dockerfile` | 5173 (host) | Sí, desarrollo local |
| n8n | Instalación local de evaluación | — | No |

---

## 3. Docker Compose

El Compose de stack completo y canónico es [`docker-compose.yml`](../docker-compose.yml), desde la raíz del repositorio.

```bash
cp .env.example .env
# Define JWT_PRIVATE_KEY y reemplaza los secretos de desarrollo.
docker compose up --build
```

Los servicios comparten la red privada `app`. `orders` llama a `catalog` directamente en `http://catalog:3001`, con `x-internal-token` y timeout predeterminado de 3000 ms; no se hacen reintentos automáticos. `catalog` y `orders` no publican puertos al host. El gateway es el único punto de entrada previsto para clientes; el puerto local de `security` existe para desarrollo y no debe exponerse en producción.

### Consumo, límites y mantenimiento

Auditoría Docker (2026-12-16) y ajustes aplicados al Compose y a los Dockerfiles:

- **Consumo en reposo medido:** ~8–11 MiB `frontend`, ~26–34 MiB `catalog`/`orders`/`gateway`, ~77–81 MiB `security` y ~22–24 MiB PostgreSQL (~220 MiB en total). CPU en reposo ~0 %; antes los healthchecks cada 10 s provocaban picos de 29–64 %. Los límites son holgados para evitar que un proceso descontrolado consuma toda la máquina.

| Servicio | Memoria máx. | CPUs | PIDs | Healthcheck |
|---|---|---|---|---|
| `db` | 512 MB | 1.0 | 256 | `pg_isready` + validación de esquema/seed cada 30 s (antes 10 s) |
| `security` | 256 MB | 0.5 | 128 | socket TCP local cada 30 s (antes `python -c urllib` cada 10 s) |
| `catalog` | 192 MB | 0.5 | 128 | `wget` a `/health` cada 30 s (antes `node -e` cada 10 s) |
| `orders` | 192 MB | 0.5 | 128 | `wget` a `/health` cada 30 s |
| `gateway` | 256 MB | 0.5 | 128 | `wget` a `/health` cada 30 s |
| `frontend` | 128 MB | 0.25 | 64 | `wget` a `/` cada 30 s |
| `n8n` | 512 MB | 0.5 | 256 | `wget` a `/healthz` cada 30 s |

- **Logs:** `json-file` con rotación `max-size=10m` y `max-file=3` (30 MiB por servicio). Antes no había rotación y el disco podía crecer sin límite.
- **Aislamiento:** `no-new-privileges` en servicios de aplicación, `init: true` para señales/zombis y PostgreSQL de `docker-compose.test.yml` expuesto solo en `127.0.0.1`.
- **Imágenes:** se eliminaron las dependencias de Prisma sin uso en el backend (no había imports ni schema; `node_modules` de producción bajó de ~335 MB a ~30 MB y cada imagen backend pasó de **712 MB a 275 MB**, −61 %). `frontend` (74 MB) y `security` (332 MB) no cambian de tamaño. Los Dockerfiles usan dependencias de producción reales con `npm ci --omit=dev`, caché de BuildKit y `.dockerignore` más estricto (tests, docs, E2E).
- **Limpieza de disco local** (las imágenes E2E y la caché de build se acumulan):
  ```bash
  docker image prune -f        # imágenes sin tag
  docker builder prune -f      # caché de build (7+ GB en equipos con muchos builds)
  docker system df             # ver uso actual
  ```
  No uses `docker compose down -v` salvo que quieras borrar la base local (`postgres_data`).

### Limitaciones conocidas

1. **Compose backend-only:** [`Backend/docker-compose.yml`](../Backend/docker-compose.yml) es una alternativa parcial; para el stack completo usa el Compose raíz.
2. **Volúmenes existentes:** los scripts de inicialización de PostgreSQL solo corren al crear un volumen nuevo. Aplica explícitamente los deltas de [`data-contracts.md`](data-contracts.md) en bases ya existentes.
3. **Demo pública:** proveedor, dominio, HTTPS y publicación segura de servicios aún deben configurarse. El Compose raíz es para desarrollo/CI, no debe publicarse directamente.
4. **n8n:** no forma parte del despliegue. Su diseño está en [`automation.md`](automation.md) y su instalación local en `infra/n8n/`; no se publica.
5. **CI/CD:** [`ci.yml`](../.github/workflows/ci.yml) valida código, OpenAPI, Compose y E2E; [`release-ghcr.yml`](../.github/workflows/release-ghcr.yml) publica las cinco imágenes en GHCR. El despliegue a Render se hace aplicando [`render.yaml`](../render.yaml) y los pasos manuales de [`deploy-render.md`](deploy-render.md); no hay deploy automático a Render.

> Estas limitaciones son de infraestructura. Corregirlas requiere cambios de código o del compose, fuera del alcance de la documentación.

---

## 4. Variables y secretos

| Variable | Obligatoria en Compose | Para qué |
|---|---|---|
| `POSTGRES_PASSWORD` | No (valor local por defecto) | Contraseña del PostgreSQL local; reemplazar el valor de desarrollo. |
| `JWT_PRIVATE_KEY` | Sí | Firmar tokens en `security`. |
| `CATALOG_DATABASE_URL` | No (tiene valor local) | Conexión de catálogo. |
| `ORDERS_DATABASE_URL` | No (tiene valor local) | Conexión de pedidos. |
| `INTERNAL_SERVICE_TOKEN` | No (tiene valor de desarrollo) | Autenticación de llamadas internas; reemplazar antes de compartir el entorno. |
| `JWT_ISSUER`, `JWT_AUDIENCE` | No (tienen valor) | Emisor y audiencia esperados. |
| `CORS_ORIGINS` | No (tiene valor) | Origen permitido del frontend. |
| `LOG_LEVEL` | No (tiene valor) | Nivel de logs. |

Reglas:

- Los `.env` **no se versionan**; solo [`.env.example`](../.env.example).
- No se reutilizan credenciales entre servicios.
- `JWT_PRIVATE_KEY`, `POSTGRES_PASSWORD` e `INTERNAL_SERVICE_TOKEN` deben reemplazarse antes de una demo compartida.
- No se imprimen tokens, contraseñas ni cuerpos completos en logs.

---

## 5. Bases de datos y migraciones

| Base | Responsable | Cómo se crea |
|---|---|---|
| `security_db` | Equipo de seguridad | Servicio `db` en el Compose raíz + migraciones Alembic. |
| `catalog_db` | Equipo de datos | [`Databases/init/003_catalog_db.sql`](../Databases/init/003_catalog_db.sql) + [`007_catalogo_backend.sql`](../Databases/migrations/007_catalogo_backend.sql). |
| `orders_db` | Equipo de datos | [`Databases/init/004_orders_db.sql`](../Databases/init/004_orders_db.sql) + [`006_orders_codigo_schema.sql`](../Databases/migrations/006_orders_codigo_schema.sql). |

El Compose raíz aplica esos dos deltas en una base nueva antes de cargar el catálogo de demostración. En volúmenes existentes, respaldar las bases y ejecutar los scripts de migración explícitamente; el init de PostgreSQL no se repite sobre un volumen ya creado.

Migraciones de seguridad:

```bash
cd microservices/security/security-service
alembic upgrade head
```

Los seeds están en [`Databases/seeds/`](../Databases/seeds/). El esquema y las migraciones de catálogo y pedidos son propiedad del equipo de datos; el backend no los diseña por su cuenta (ADR-0004).

---

## 6. Checklist previo a la demo

- [ ] Variables obligatorias definidas en `.env`.
- [ ] Workflow CI en verde, incluido el smoke test del Compose y la repetibilidad del seed.
- [ ] `security_db` creada y migrada.
- [ ] `catalog_db` y `orders_db` creadas con los deltas aplicados.
- [ ] Gateway responde `/health`.
- [ ] Catálogo y pedidos responden `/health`.
- [ ] Seguridad responde `/health` y JWKS.
- [ ] Login y refresh funcionan contra la base real.
- [ ] Frontend apunta al gateway correcto.
- [ ] Logs sin secretos ni datos personales.
- [ ] Demo pública responde por HTTPS con certificado válido y URL documentada.
- [ ] `python3 scripts/check_render_readiness.py` sin pendientes ni errores.
- [ ] `scripts/verify_render_deploy.py` devuelve 11/11 OK y el registro está en [`render-evidence.md`](render-evidence.md).
- [ ] n8n no está expuesto.
- [ ] El puerto de `security` solo se publica en desarrollo local, no en producción.

---

## 7. Demo o producción (Render, Opción A)

El proveedor es Render, con el Blueprint [`render.yaml`](../render.yaml) y la guía
completa en [`deploy-render.md`](deploy-render.md). Resumen:

1. Aplicar el Blueprint: frontend estático, gateway/security/catalog/orders web free
   y una sola base `perfumes-db` free.
2. Crear las tres bases lógicas (`security_db`, `catalog_db`, `orders_db`) y aplicar
   esquemas, seeds y migraciones desde local contra la URL externa.
3. Cargar secretos en Render (no en el repositorio): `JWT_PRIVATE_KEY`,
   `INTERNAL_SERVICE_TOKEN`, `DATABASE_URL`, `CORS_ORIGINS` y `SMTP_*`.
4. Publicar los paquetes GHCR como públicos o configurar la credencial de registry.
5. Desplegar en orden: security → catalog/orders → gateway → frontend (con
   `VITE_API_URL` de build apuntando al gateway).
6. Configurar logs en Render y revisar [`security.md`](security.md).
7. Documentar el rollback (redesplegar imágenes anteriores o restaurar la base).

La guía paso a paso está en [`deploy-render.md`](deploy-render.md#6-despliegue-paso-a-paso-fase-4),
el chequeo previo se ejecuta con `scripts/check_render_readiness.py`, la
verificación posterior con `scripts/verify_render_deploy.py` y el registro de
evidencia/checklist de cierre vive en [`render-evidence.md`](render-evidence.md).

**Limitaciones del plan free que afectan la demo:** la base expira a los 30 días,
los servicios web free se apagan a los 15 min sin tráfico (~1 min de arranque) y
hay 750 horas de instancia al mes. `catalog` y `orders` quedan accesibles por URL
pública y se protegen con `x-internal-token`; para privacidad real se requiere el
plan pago descrito en [`deploy-render.md`](deploy-render.md#8-alternativa-de-pago).
Los respaldos automáticos no existen en la base free.

La automatización con n8n **no** se despliega en la beta. Si se autoriza después, debe quedar en red interna, con credenciales propias y rol de solo lectura.

---

## 8. Rollback

| Situación | Acción |
|---|---|
| Falla un servicio | Volver a la imagen o commit anterior del servicio. |
| Falla una migración | Restaurar el backup y revisar la migración antes de reintentar. |
| Falla el gateway | Mantener el servicio anterior y revisar configuración/CORS. |
| Falla la demo | Ejecutar el guion local con datos de ejemplo. |

El rollback de base de datos exige backup previo; no se improvisa sobre datos reales.

---

## 9. Referencias

- [`getting-started.md`](getting-started.md)
- [`testing.md`](testing.md)
- [`security.md`](security.md)
- [`architecture.md`](architecture.md)
- [`data-contracts.md`](data-contracts.md)
- [`docker-compose.yml`](../docker-compose.yml)
- [`.env.example`](../.env.example)
- [`microservices/security/security-service/Dockerfile`](../microservices/security/security-service/Dockerfile)

---

**Última actualización:** 2026-12-16
