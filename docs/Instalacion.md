# Guía de Instalación y Despliegue — Perfumes GOLD

Guía práctica para instalar, ejecutar y verificar Perfumes GOLD en **otro equipo** (Linux, WSL2, macOS o Windows con Docker) y para desplegarlo en Render. Está pensada para que alguien nuevo en el proyecto pueda arrancarlo sin adivinar comandos.

> **Estado (2026-12-17):** el entorno local con Docker está verificado (6 contenedores healthy, 77/77 pruebas del backend en verde). El despliegue público en Render está **pendiente de ejecutar los pasos externos** (aplicar el Blueprint, cargar la URL de base, SMTP y habilitar acceso a GHCR); ver [`deploy-render.md`](deploy-render.md) y [`render-evidence.md`](render-evidence.md).

## Contenido

1. [Requisitos por equipo](#1-requisitos-por-equipo)
2. [Obtener el código](#2-obtener-el-código)
3. [Modo A — Docker Compose (recomendado)](#3-modo-a--docker-compose-recomendado)
4. [Modo B — Ejecución manual sin contenedores](#4-modo-b--ejecución-manual-sin-contenedores)
5. [Modo C — Compose solo backend (parcial)](#5-modo-c--compose-solo-backend-parcial)
6. [Pruebas y calidad](#6-pruebas-y-calidad)
7. [Actualizar el proyecto en otra máquina](#7-actualizar-el-proyecto-en-otra-máquina)
8. [Solución de problemas](#8-solución-de-problemas)
9. [Despliegue en Render (producción, Opción A $0)](#9-despliegue-en-render-producción-opción-a-0)
10. [Seguridad y buenas prácticas](#10-seguridad-y-buenas-prácticas)
11. [Checklist de instalación nueva](#11-checklist-de-instalación-nueva)
12. [Referencias](#12-referencias)

---

## 1. Requisitos por equipo

| Herramienta | Versión mínima | ¿Cuándo se necesita? | Verificación |
|---|---|---|---|
| Git | Reciente | Siempre | `git --version` |
| Docker Engine / Docker Desktop | 24+ | Modo A (recomendado) | `docker --version` |
| Docker Compose (plugin v2) | 2.20+ | Modo A | `docker compose version` |
| Node.js | 22 LTS | Generar llaves JWT, pruebas y frontend/backend manual | `node -v` |
| npm | 10+ | Igual que Node | `npm -v` |
| Python | 3.12+ | Pruebas o ejecución manual de `security-service` | `python3 --version` |
| PostgreSQL | 16 | Solo Modo B (en Modo A va en contenedor) | `psql --version` |

**Recursos recomendados:** 2 CPU, 4 GB de RAM libres y ~5 GB de disco para imágenes, build y datos. En ejecución el stack consume ~193 MiB de RAM y ~1.1 GB en disco de imágenes.

**Puertos libres en el host:** `5173` (frontend), `3000` (gateway) y `8000` (security). En pruebas E2E se usan además `5178`, `3100`, `8100` y `55432`.

### Por sistema operativo

- **Linux (Ubuntu/Debian/Fedora):** instala Docker Engine y el plugin Compose desde la documentación oficial de Docker; agrega tu usuario al grupo `docker` (`sudo usermod -aG docker "$USER"`), cierra sesión y vuelve a entrar para no usar `sudo`. Instala Node 22 (por ejemplo con `nvm` o el repositorio de tu distribución) y Python 3.12 con `venv`.
- **macOS (Intel o Apple Silicon):** instala Docker Desktop o Colima y Homebrew. Las imágenes del proyecto son multiarquitectura (`node:22-alpine`, `postgres:16-alpine`, `python:3.12-slim`, `nginx:1.27-alpine`).
- **Windows:** usa **WSL2 con Ubuntu** y Docker Desktop con integración WSL. Clona el repositorio **dentro del sistema de archivos de Linux** (por ejemplo `~/proyectos`), no en `/mnt/c`, para evitar lentitud y problemas de finales de línea. Antes de clonar ejecuta `git config --global core.autocrlf input`: los scripts `.sh` montados en contenedores fallan si se convierten a CRLF. Los comandos de esta guía se ejecutan en la terminal WSL.

---

## 2. Obtener el código

```bash
git clone https://github.com/AgudeloAlexander623/PerfumeriaGOLD.git
cd PerfumeriaGOLD
```

Alternativa por SSH: `git clone git@github.com:AgudeloAlexander623/PerfumesPAYDAY.git` (redirige al repositorio actual). Trabaja sobre `main` o crea una rama para tus cambios:

```bash
git checkout main
git pull --ff-only origin main
```

---

## 3. Modo A — Docker Compose (recomendado)

Levanta el stack completo sin instalar PostgreSQL, Python ni dependencias de los servicios en tu sistema:

`db` (PostgreSQL 16 con `security_db`, `catalog_db` y `orders_db`) + `security` + `catalog` + `orders` + `gateway` + `frontend`.

### Paso 1 — Crear el `.env` raíz

```bash
cp .env.example .env
```

En PowerShell de Windows (si no usas WSL): `Copy-Item .env.example .env`.

El archivo `.env` está ignorado por Git. Para desarrollo local los valores por defecto sirven; si expones el entorno en una red compartida, cambia `POSTGRES_PASSWORD` (y las URLs que lo contienen) y `INTERNAL_SERVICE_TOKEN`.

### Paso 2 — Generar las llaves JWT de desarrollo

El servicio `security` firma tokens RS256 y **no arranca** con el marcador de ejemplo. Genera un par de llaves y copia la clave privada:

```bash
cd Backend
npm ci
npm run jwt:keys
cd ..
```

El comando imprime dos líneas:

```text
JWT_PUBLIC_KEY=...
JWT_PRIVATE_KEY=...
```

Abre `.env` y reemplaza el valor completo de `JWT_PRIVATE_KEY=` por el texto que aparece **después del signo `=`** en la línea `JWT_PRIVATE_KEY=...`. No pegues el prefijo `JWT_PRIVATE_KEY=` dos veces ni dejes `REEMPLAZAR_CON_PRIVATE_KEY_BASE64`.

> Estas llaves son solo para desarrollo. Para producción se generan con `scripts/generate_render_secrets.py` (ver sección 9). Nunca reutilices llaves de desarrollo en producción ni subas `.env` a Git.
>
> **Nota sobre Git:** en la versión actual `Backend/node_modules` está rastreado en el repositorio. Al ejecutar `npm ci` pueden aparecer cientos de cambios en esa carpeta; no los commitees. Si quieres dejar el árbol limpio, ejecuta `git checkout -- Backend/node_modules` (o considera sacarla del índice en un commit aparte).

Alternativa sin Node: tras instalar las dependencias de Python (sección 4), `python scripts/generate_jwt_keys.py` dentro de `microservices/security/security-service` imprime el mismo formato de par de llaves.

### Paso 3 — Levantar el entorno

```bash
docker compose up --build -d
```

La primera construcción descarga imágenes y dependencias: puede tardar varios minutos. Las siguientes son mucho más rápidas gracias a la caché de BuildKit. Espera a que los seis contenedores queden `healthy`:

```bash
docker compose ps
```

Debes ver `db`, `security`, `catalog`, `orders`, `gateway` y `frontend` en estado `Up ... (healthy)`. Si algún servicio aparece `unhealthy` o reiniciándose, revisa `docker compose logs <servicio>` y la sección 8.

En el primer arranque con volumen nuevo, PostgreSQL ejecuta automáticamente:

- creación de las tres bases y sus esquemas;
- migraciones `006_orders_codigo_schema.sql` y `007_catalogo_backend.sql`;
- seeds `001_roles.sql`, `002_catalogo.sql` y `003_permisos.sql`;
- migraciones Alembic de `security_db` al iniciar el contenedor `security`.

### Paso 4 — Verificar que responde

```bash
curl -fsS http://localhost:3000/health; echo
curl -fsS http://localhost:8000/health; echo
curl -fsS http://localhost:8000/.well-known/jwks.json | head -c 200; echo
curl -fsS "http://localhost:3000/api/v1/products" | head -c 200; echo
```

Los cuatro comandos deben devolver HTTP 200 (el último, un JSON con `data` y `pagination`; la API pagina de 20 en 20). Comprueba los datos iniciales:

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d catalog_db -Atqc \
  "SELECT (SELECT count(*) FROM productos), (SELECT count(*) FROM presentaciones), (SELECT count(*) FROM marcas), (SELECT count(*) FROM familias_olfativas)"'
```

Resultado esperado en un volumen nuevo: `30|90|6|6`.

Abre en el navegador **http://localhost:5173** y prueba el flujo: registro (`/register`), inicio de sesión (`/login`), catálogo, carrito (`/cart`), checkout y pedidos (`/orders`).

| Servicio | URL local | Puerto en host | Notas |
|---|---|---|---|
| Frontend | `http://localhost:5173` | `5173` | Nginx sirve la SPA compilada |
| Gateway | `http://localhost:3000` | `3000` | Único punto de entrada de la API |
| Security | `http://localhost:8000` | `8000` | `/health`, `/.well-known/jwks.json`; no publicar en producción |
| Catalog | `http://catalog:3001/health` | — | Solo red interna Docker |
| Orders | `http://orders:3002/health` | — | Solo red interna Docker |
| PostgreSQL | `db:5432` | — | Solo red interna; descomenta `DB_PORT` en `.env` para inspeccionar |

El navegador llama al gateway en `VITE_API_URL` (por defecto `http://localhost:3000`), y gateway/security aceptan el origen `CORS_ORIGINS` (por defecto `http://localhost:5173`). Si cambias puertos u orígenes, actualiza **ambas** variables en `.env` y reconstruye el frontend (`docker compose build frontend`) antes de levantar de nuevo.

### Paso 5 — Comandos del día a día

```bash
docker compose ps                 # estado y salud
docker compose logs -f gateway    # logs en vivo de un servicio
docker compose logs --tail=100 security
docker compose restart gateway    # reiniciar un servicio
docker compose up -d --build      # reconstruir tras cambios de código
docker compose down               # detener CONSERVANDO los datos
docker compose down -v            # ⚠ borra el volumen de PostgreSQL y TODOS los datos locales
```

No uses `docker compose down -v` para “actualizar” un esquema: con `down` los datos se conservan y las migraciones se aplican de forma controlada (ver abajo).

### Paso 6 — Respaldar y actualizar una base existente

Los scripts de inicialización de PostgreSQL **solo se ejecutan cuando el volumen está vacío**. En un volumen ya creado, respalda antes de migrar:

```bash
set -e
mkdir -p "$HOME/backups/perfumesgold"
backup="$HOME/backups/perfumesgold/catalog_db_pre_migration_$(date +%Y%m%d_%H%M%S).dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d catalog_db -Fc' > "$backup"
pg_restore --list < "$backup" >/dev/null
```

Aplica la migración de catálogo y el seed de forma idempotente:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/migrations/007_catalogo_backend.sql
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/seeds/002_catalogo.sql
```

El seed usa `ON CONFLICT DO NOTHING`: repetirlo no duplica productos ni reinicia el stock. El procedimiento completo y las consultas de conteo están en [`docker-runbook.md`](docker-runbook.md).

### Notas de consumo y limpieza

- Cada servicio tiene límites de memoria/CPU/PIDs, logs rotados (`10 MB` × 3 archivos) y healthchecks cada 30 s; no hace falta configurar nada adicional.
- Si el disco de Docker crece con imágenes viejas de builds o E2E:

```bash
docker image prune -f
docker builder prune -f
docker system df
```

No borres volúmenes con `docker volume prune` si tienes bases locales que quieras conservar.

---

## 4. Modo B — Ejecución manual sin contenedores

Útil si necesitas depurar con recarga en caliente (`--reload`, `tsx watch`) o no puedes usar Docker. Requiere PostgreSQL 16, Node 22 y Python 3.12 instalados.

### 4.1 PostgreSQL

Crea un usuario de desarrollo (o usa uno existente) y ejecuta los scripts desde la raíz, conectado como superusuario (`postgres`):

```bash
psql -U postgres -f Databases/init/001_crear_bases_de_datos.sql
psql -U postgres -f Databases/init/002_security_db.sql
psql -U postgres -f Databases/init/003_catalog_db.sql
psql -U postgres -f Databases/init/004_orders_db.sql
psql -U postgres -f Databases/migrations/006_orders_codigo_schema.sql
psql -U postgres -f Databases/migrations/007_catalogo_backend.sql
psql -U postgres -f Databases/seeds/001_roles.sql
psql -U postgres -f Databases/seeds/002_catalogo.sql
psql -U postgres -f Databases/seeds/003_permisos.sql
```

Las URLs por defecto de los servicios apuntan a usuarios locales `security`, `catalog`, `orders` y `perfumesgold`. Si usas otro usuario/clave, exporta las variables `DATABASE_URL` correspondientes en cada terminal (o crea esos roles con los privilegios adecuados).

### 4.2 Servicio de seguridad

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate            # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -e ".[dev]"
cp .env.example .env
python scripts/generate_jwt_keys.py   # copia JWT_PRIVATE_KEY a .env
# Edita .env: DATABASE_URL con tu usuario/clave local de PostgreSQL
alembic upgrade head
uvicorn app.main:create_app --factory --reload --port 8000
```

Verifica `http://localhost:8000/health` y `http://localhost:8000/.well-known/jwks.json`.

### 4.3 Backend Node (tres terminales)

Los servicios Node **no cargan `.env` automáticamente**: leen `process.env` y usan valores por defecto de desarrollo. Exporta las variables necesarias en cada terminal.

```bash
cd Backend
npm ci
```

Terminal 1 — catálogo:

```bash
cd Backend
export DATABASE_URL="postgresql://TU_USUARIO:TU_CLAVE@localhost:5432/catalog_db"
export INTERNAL_SERVICE_TOKEN="development-internal-token"   # ≥ 16 caracteres
npm run dev:catalog      # http://localhost:3001/health
```

Terminal 2 — pedidos:

```bash
cd Backend
export DATABASE_URL="postgresql://TU_USUARIO:TU_CLAVE@localhost:5432/orders_db"
export INTERNAL_SERVICE_TOKEN="development-internal-token"
export CATALOG_SERVICE_URL="http://localhost:3001"
npm run dev:orders       # http://localhost:3002/health
```

Terminal 3 — gateway:

```bash
cd Backend
npm run dev:gateway      # http://localhost:3000/health
```

El gateway usa por defecto `http://localhost:8000`, `http://localhost:3001` y `http://localhost:3002`; si cambias algún puerto, exporta `SECURITY_SERVICE_URL`, `CATALOG_SERVICE_URL`, `ORDERS_SERVICE_URL` y `CORS_ORIGINS`.

### 4.4 Frontend

```bash
cd Frontend
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm ci
npm run dev              # http://localhost:5173
```

El detalle de variables y problemas frecuentes está en [`getting-started.md`](getting-started.md).

---

## 5. Modo C — Compose solo backend (parcial)

[`Backend/docker-compose.yml`](../Backend/docker-compose.yml) levanta `security-db + security + gateway + catalog + orders`, **sin frontend** y **sin crear** `catalog_db` ni `orders_db`. Usa otro contrato de variables y no debe mezclarse con el `.env` raíz.

```bash
cp Backend/.env.example Backend/.env
# Edita Backend/.env: JWT_PRIVATE_KEY, SECURITY_DB_PASSWORD,
# CATALOG_DATABASE_URL, ORDERS_DATABASE_URL e INTERNAL_SERVICE_TOKEN
docker compose -f Backend/docker-compose.yml --env-file Backend/.env up --build
```

Pasa siempre `--env-file Backend/.env`. Para el proyecto completo usa el Modo A.

---

## 6. Pruebas y calidad

```bash
# Backend: lint, tipos, build y pruebas unitarias
cd Backend && npm ci && npm run lint && npm run typecheck && npm test

# Contratos OpenAPI
npm run typecheck:contracts

# Frontend: lint, pruebas y build de producción
cd ../Frontend && npm ci && npm run lint && npm test && npm run build

# Seguridad: linter y pytest (con su venv activo)
cd ../microservices/security/security-service
pip install -e ".[dev]"
ruff check app tests
pytest -q
```

**Pruebas E2E (Playwright + Compose aislado):**

```bash
cp .env.e2e.example .env.e2e
cd Backend && npm run jwt:keys
# Copia la clave privada generada a JWT_PRIVATE_KEY en .env.e2e
cd ../Frontend && npx playwright install chromium
cd ..
scripts/run-e2e.sh
```

El script crea un proyecto Compose temporal, ejecuta integración y Playwright, y lo elimina al terminar sin tocar tu volumen normal. Detalles en [`testing.md`](testing.md).

---

## 7. Actualizar el proyecto en otra máquina

```bash
git pull --ff-only origin main
# Si .env.example incorporó variables nuevas, compáralo con tu .env (no lo sobreescribas)
docker compose up --build -d
docker compose ps
```

- Tras cambios de código, `docker compose up --build -d` reconstruye las imágenes necesarias y recrea solo los contenedores afectados.
- Si cambias variables del frontend (`VITE_API_URL`) o los puertos, usa `docker compose build frontend` y `docker compose up -d`.
- Si cambian migraciones o seeds y el volumen ya existe, aplica los pasos de la sección 3.6; **no** borres el volumen.
- Si cambian dependencias del backend, no hace falta `npm ci` en el host para Docker: el `Dockerfile` ejecuta `npm ci` dentro de la imagen.

---

## 8. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `docker: command not found` o `Cannot connect to the Docker daemon` | Docker no instalado o servicio detenido | Instala/inicia Docker Desktop o `sudo systemctl start docker` |
| `permission denied while trying to connect to the Docker daemon socket` | Usuario sin grupo `docker` | `sudo usermod -aG docker "$USER"` y vuelve a iniciar sesión |
| `port is already allocated` / puerto ocupado | Otro proceso usa 3000, 5173 u 8000 | Libera el puerto o cámbialo en `.env` (actualiza `CORS_ORIGINS` y `VITE_API_URL` y reconstruye frontend) |
| `security` se reinicia o no llega a `healthy` | `JWT_PRIVATE_KEY` sigue con el marcador o es inválida | Genera llaves con `npm run jwt:keys` y pega la clave privada completa en `.env`; revisa `docker compose logs security` |
| `catalog`/`orders` esperan indefinidamente | `db` aún inicializando o `unhealthy` | Espera el primer arranque; revisa `docker compose ps` y `docker compose logs db` |
| Error `/bin/sh^M: bad interpreter` al inicializar `db` | Archivos con CRLF (clon en Windows) | Clona dentro de WSL y usa `git config --global core.autocrlf input` |
| Errores de CORS o el frontend no encuentra la API | `VITE_API_URL`/`CORS_ORIGINS` no coinciden con el origen/puerto real | Alinea ambas variables en `.env`, ejecuta `docker compose build frontend` y `docker compose up -d` |
| `No existe .env.e2e` o faltan navegadores | E2E sin configurar | Copia `.env.e2e.example`, agrega la llave JWT y ejecuta `npx playwright install chromium` |
| `No module named cryptography` o similar (modo manual) | Dependencias Python no instaladas en el venv | Activa el venv y ejecuta `pip install -e ".[dev]"` dentro de `security-service` |
| El disco de Docker crece | Imágenes antiguas/caché de builds | `docker image prune -f` y `docker builder prune -f`; no borres volúmenes con datos |
| La base no refleja migraciones nuevas | El volumen ya existía y el entrypoint no se re-ejecuta | Respaldar y aplicar migraciones/seeds manualmente (sección 3.6) |

---

## 9. Despliegue en Render (producción, Opción A $0)

El blueprint [`render.yaml`](../render.yaml) define la Opción A de costo $0: un PostgreSQL free (`perfumes-db`) con tres bases lógicas, cuatro servicios web free (`security`, `catalog`, `orders`, `gateway`) con imágenes inmutables de GHCR y `frontend` como sitio estático con rewrite SPA.

**Estado actual:** las URLs públicas aún **no están activas**; falta ejecutar los pasos externos en Render/GitHub. No hay credenciales reales en el repositorio.

Resumen del flujo (guía completa en [`deploy-render.md`](deploy-render.md)):

1. **GHCR:** hacer públicos los cinco paquetes `perfumes-*` en GitHub → Packages, o configurar la credencial `ghcr-perfumes` en Render.
2. **Blueprint:** Render → **New → Blueprint** → repositorio, rama `main`.
3. **Base de datos:** copiar la **External Database URL** de `perfumes-db` en `.render-db-url` (ignorado por Git) y ejecutar `python3 scripts/init_render_db.py`.
4. **Secretos:** ejecutar `python3 scripts/generate_render_secrets.py` (genera `.render-secrets/state.json` y los `.env` por servicio, ignorados por Git). Para SMTP usa el proveedor real; en Render free el puerto SMTP compatible es `2525` con `starttls`.
5. **Chequeo previo:** `python3 scripts/check_render_readiness.py` (hoy reporta pendientes esperados: `.render-db-url`, SMTP y GHCR privado). Debe quedar sin pendientes ni errores.
6. **Desplegar en orden:** `security` → `catalog` y `orders` → `gateway` → `frontend`.
7. **Verificar:** `scripts/verify_render_deploy.py` debe devolver 11/11 OK y comprobar HTTPS, JWKS, catálogo, CORS y SPA.
8. **Evidencia:** completar el registro de [`render-evidence.md`](render-evidence.md) (requisito 8 / I-01).

| Servicio | URL de producción (cuando el blueprint esté aplicado) |
|---|---|
| Frontend | `https://<tu-frontend>.onrender.com` |
| Gateway / API | `https://<tu-gateway>.onrender.com` (`/health`) |
| Security | `https://<tu-security>.onrender.com` (`/health`, `/.well-known/jwks.json`) |
| Catálogo / Pedidos | Servicios web con URL pública protegida por `x-internal-token` |

> **Limitaciones del plan free:** los servicios web se duermen por inactividad (primer acceso tarda ~1 min), hay límite de 750 horas/mes y la base free expira a los 30 días. Para producción estable/privada, ver la alternativa de pago en [`deploy-render.md`](deploy-render.md). Otro cambio de backend en `main` requiere ejecutar `scripts/pin_ghcr_tags.py` tras el release de GHCR y redesplegar.

---

## 10. Seguridad y buenas prácticas

- **Nunca** subas `.env`, `.env.e2e`, `.render-secrets/` ni `.render-db-url`: están en `.gitignore`. Solo se versionan los `.env.example`.
- Las llaves JWT, contraseñas de PostgreSQL y `INTERNAL_SERVICE_TOKEN` generados son de desarrollo. Cámbialos antes de compartir una red o demo.
- No publiques los puertos de PostgreSQL, `security`, `catalog` ni `orders` a Internet; en local solo gateway y frontend (y security para depuración) se exponen al host.
- `n8n` es aislado y opcional (ver [`automation.md`](automation.md) e [`infra/n8n/README.md`](../infra/n8n/README.md)); no se publica.
- Tras un `docker compose down` los datos siguen en el volumen; respalda antes de cualquier migración.
- Nota de mantenimiento del repo: `Backend/node_modules` está rastreado por Git; evita commitear cambios masivos de esa carpeta y considera sacarla del índice en un commit dedicado (`git rm -r --cached Backend/node_modules`).

---

## 11. Checklist de instalación nueva

- [ ] Git, Docker + Compose y Node 22 instalados y verificados (`node -v`, `docker compose version`).
- [ ] Repositorio clonado en `main` (en Windows, dentro de WSL y con `core.autocrlf input`).
- [ ] `.env` creado a partir de `.env.example`.
- [ ] Llaves JWT generadas con `npm run jwt:keys` y `JWT_PRIVATE_KEY` pegada en `.env`.
- [ ] `docker compose up --build -d` termina con los 6 contenedores `healthy`.
- [ ] `/health` de gateway y security responden 200; JWKS y `/api/v1/products` responden.
- [ ] Conteo de catálogo: 30 productos, 90 presentaciones, 6 marcas, 6 familias.
- [ ] Flujo en navegador `http://localhost:5173`: registro, login, catálogo, carrito y pedidos.
- [ ] (Opcional) pruebas unitarias, lint, build y E2E en verde.
- [ ] (Producción) pasos de la sección 9 completados y evidencia en `docs/render-evidence.md`.

---

## 12. Referencias

- [`README.md`](../README.md) — descripción del proyecto, arquitectura, estado y guía rápida.
- [`deploy-render.md`](deploy-render.md) — despliegue paso a paso en Render, secretos y verificación.
- [`render-evidence.md`](render-evidence.md) — checklist y registro de evidencia del requisito 8 / I-01.
- [`deployment.md`](deployment.md) — entornos, variables, consumo, límites Docker y rollback.
- [`docker-runbook.md`](docker-runbook.md) — operación diaria, respaldos y migraciones en Compose.
- [`getting-started.md`](getting-started.md) — inicio rápido por componente y solución de problemas.
- [`testing.md`](testing.md) — pruebas unitarias, integración, contratos y E2E.
