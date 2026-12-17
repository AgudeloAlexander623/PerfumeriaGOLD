# Evidencia de despliegue en Render — requisito 8 / I-01

> **Estado:** preparación completa en el repositorio; **pendiente** aplicar el
> Blueprint en Render, cargar SMTP/base reales y ejecutar la verificación final.
> **Guía operativa:** [`deploy-render.md`](deploy-render.md).
> **Blueprint:** [`render.yaml`](../render.yaml) (Opción A, costo $0).
> **Última actualización:** 2026-12-16.

Este documento es la plantilla de evidencia y el registro de cierre del
requisito 8. Lo que dice "OK" ya se ejecutó y es reproducible; lo que dice
"PENDIENTE" requiere la cuenta de Render o un proveedor SMTP reales.

---

## 1. Estado por fase

| Fase | Entregable | Evidencia / validación | Estado |
|---|---|---|---|
| 0 | Blueprint Opción A (`render.yaml`) | Validado contra el esquema JSON oficial de Render (`render.yaml valid`): 1 Postgres free (`perfumes-db`), 4 web free (`security`, `catalog`, `orders`, `gateway`) y `frontend` como static site free; frontend con rewrite SPA. | OK |
| 1 | `scripts/init_render_db.py` | Probado dos veces contra Postgres 16 efímero (idempotente): crea `security_db`, `catalog_db`, `orders_db`, aplica esquemas `003`/`004`, deltas `006`/`007`, seed `002` (30 productos / 900 unidades) y `alembic upgrade head` (`0006_create_oauth_accounts`). | OK en local; **PENDIENTE** contra `perfumes-db` de Render |
| 2 | Imágenes GHCR inmutables + `scripts/pin_ghcr_tags.py` | `release-ghcr.yml` run [#49954947809](https://github.com/AgudeloAlexander623/PerfumeriaGOLD/actions/runs/49954947809) (`Success`, commit `ce453ac`, 5/5 jobs) y run [#49931172413](https://github.com/AgudeloAlexander623/PerfumeriaGOLD/actions/runs/49931172413) (`07aaea0`). `render.yaml` fijado a `sha-ce453ac`; `pin_ghcr_tags.py --check` → OK. | OK en repo; **PENDIENTE** acceso GHCR (5/5 paquetes responden HTTP 401 en anónimo) |
| 3 | `scripts/generate_render_secrets.py` + `.env` por servicio | Genera RSA 2048 (PEM base64), `kid` = thumbprint RFC 7638 y `INTERNAL_SERVICE_TOKEN`; los reutiliza entre ejecuciones (`--rotate` rota). Probado: los `.env` de `gateway`, `catalog` y `orders` pasan sus esquemas Zod con `NODE_ENV=production`; `Settings` + `JwtIssuer` de security cargan la clave y el `kid` coincide. | OK en repo; **PENDIENTE** `DATABASE_URL` y SMTP reales |
| 4 | Runbook de despliegue + `scripts/verify_render_deploy.py` | Runbook paso a paso en [`deploy-render.md`](deploy-render.md). Verificador con 11 comprobaciones de solo lectura; probado contra servidor simulado: 11/11 OK y fallo detectado con exit 1 al exigir más productos. | OK en repo; **PENDIENTE** ejecutarlo contra la URL pública |
| 5 | `scripts/check_render_readiness.py` + este documento | Chequeo previo integral (blueprint, imágenes, secretos, `.render-db-url`, GHCR, artefactos); sale con código 1/2 mientras haya pendientes/errores. | OK en repo; ver salida actual abajo |

### ¿Por qué sigue pendiente el despliegue?

No hay credenciales/CLI de Render en este entorno. La cuenta de Render, la
External Database URL y un proveedor SMTP son datos externos al repositorio y
no existen en la documentación ni en `.env` local; además los cinco paquetes
GHCR siguen privados (HTTP 401). El blueprint, los scripts y la evidencia están
listos para ejecutarse en cuanto se completen los pasos de la sección 3.

---

## 2. Verificación local reproducible

```bash
# 1. Blueprint e imágenes alineadas con el código backend
python3 scripts/pin_ghcr_tags.py --check

# 2. Secretos/SMTP/DB completos (hoy falla por los 3 pendientes externos)
python3 scripts/generate_render_secrets.py --check

# 3. Chequeo integral previo al despliegue
python3 scripts/check_render_readiness.py

# 4. Tras desplegar en Render (lee URLs y kid de .render-secrets/state.json)
scripts/verify_render_deploy.py --timeout 30 --retries 3
```

Salida esperada del chequeo previo (**situación actual**, 2026-12-16):

- `Blueprint Opción A`: OK.
- `Imágenes backend GHCR`: OK (`sha-ce453ac`, backend sin cambios respecto a `origin/main`).
- `Base de datos externa (.render-db-url)`: PENDIENTE.
- `Secretos y .env de Render`: PENDIENTE (`DATABASE_URL`, `SMTP_HOST`, `SMTP_FROM_EMAIL` y credenciales SMTP).
- `Acceso a paquetes GHCR`: PENDIENTE (5/5 privados, HTTP 401).
- `Runbook, verificador y evidencias`: OK.

---

## 3. Checklist para cerrar el requisito 8

Marca cada punto al ejecutarlo y adjunta la salida/fecha en la sección 4.

- [ ] **GHCR:** hacer públicos los 5 paquetes `perfumes-*` en GitHub → Packages o crear la credencial `ghcr-perfumes` en Render (registry `ghcr.io`, PAT con `read:packages`), descomentar `creds` en `render.yaml` y desplegar.
- [ ] **Aplicar Blueprint:** Render → **New → Blueprint** → repo `AgudeloAlexander623/PerfumeriaGOLD`, rama `main`. Completar los valores `sync: false` cuando se pidan.
- [ ] **Base de datos:** copiar la **External Database URL** de `perfumes-db` en `.render-db-url` (ignorado por git).
- [ ] **Inicializar base:** `python3 scripts/init_render_db.py` (crea las 3 bases, esquemas, seed y Alembic; es idempotente).
- [ ] **SMTP:** definir `SMTP_HOST`, `SMTP_FROM_EMAIL` y, si el proveedor exige autenticación, `SMTP_USERNAME`/`SMTP_PASSWORD` en puerto 2525 con STARTTLS. Si solo se busca demo sin recuperación real, usar valores dummy documentados aquí (security arranca, pero no envía correos).
- [ ] **Secretos:** `python3 scripts/generate_render_secrets.py` y luego `python3 scripts/generate_render_secrets.py --check` → OK. Si Render asignó URLs distintas a `https://perfumes-<servicio>.onrender.com`, pasarlas con `--security-url`, `--catalog-url`, `--orders-url`, `--gateway-url`, `--frontend-url`.
- [ ] **Chequeo previo:** `python3 scripts/check_render_readiness.py` → todo OK.
- [ ] **Desplegar en orden:** `security` → `catalog` y `orders` → `gateway` → `frontend` (cargar los `.env` de `.render-secrets/`).
- [ ] **Verificación automática:** `scripts/verify_render_deploy.py` → 11/11 OK.
- [ ] **Prueba funcional en navegador:** registro, login, catálogo (30 productos), carrito, checkout simulado, perfil/pedidos; revisar consola sin errores de CORS y logs de Render sin secretos.
- [ ] **Cerrar documentación:** pegar las URLs reales en [`Instalacion.md`](Instalacion.md), completar el registro de la sección 4 y (si se actualizó la imagen) commitear `render.yaml`.

---

## 4. Registro de evidencia (completar al desplegar)

| Campo | Valor |
|---|---|
| Fecha de despliegue | `PENDIENTE (YYYY-MM-DD)` |
| Responsable | `PENDIENTE` |
| Commit desplegado | `PENDIENTE` |
| Run GHCR usado | `PENDIENTE (enlace)` |
| Opción de acceso GHCR | `PENDIENTE (público / credencial ghcr-perfumes)` |
| SMTP | `PENDIENTE (proveedor / dummy documentado)` |
| URL frontend (HTTPS) | `PENDIENTE` |
| URL gateway (HTTPS) | `PENDIENTE` |
| URL security / JWKS | `PENDIENTE` |
| URL catalog / orders | `PENDIENTE` |
| Salida de `check_render_readiness.py` | `PENDIENTE (pegar resumen)` |
| Salida de `verify_render_deploy.py` | `PENDIENTE (pegar 11/11 OK)` |
| Capturas/video de la demo | `PENDIENTE (enlaces)` |
| Observaciones / incidencias | `PENDIENTE` |

### Criterios de cierre

1. La URL pública del frontend responde por **HTTPS** con certificado válido
   (criterio I-01).
2. `scripts/verify_render_deploy.py` devuelve **11/11 OK**.
3. El flujo de navegador (registro, login, catálogo, carrito y checkout
   simulado) funciona contra el backend público.
4. El registro de la sección 4 está completo y enlazado desde el tablero/entrega.

> **Nota Opción A (I-04):** por costo $0, `catalog` y `orders` quedan como
> servicios web free con URL pública, protegidos por `x-internal-token`; la
> base Postgres no se expone salvo su URL externa con credenciales. Para
> privacidad real de red se requiere el plan pago descrito en
> [`deploy-render.md`](deploy-render.md#8-alternativa-de-pago).
