# Despliegue — Perfumes GOLD

> **Estado:** redactado (2026-12-05). Describe el despliegue previsto y las limitaciones actuales del repositorio.
> **Alcance:** Docker Compose local, variables, secretos, bases de datos y checklist previo a la demo.
> **Relacionados:** [`getting-started.md`](getting-started.md), [`architecture.md`](architecture.md), [`security.md`](security.md), [`automation.md`](automation.md).

---

## 1. Entornos

| Entorno | Uso | Estado |
|---|---|---|
| Local sin Docker | Desarrollo diario con Node, Python y PostgreSQL local. | Disponible |
| Docker Compose | Reproducir el backend y `security_db`. | Parcial: ver limitaciones |
| Demo / producción | Proveedor por definir, HTTPS y secretos reales. | Pendiente |

La beta se puede demostrar en local. El despliegue público no es un requisito de aceptación.

---

## 2. Componentes desplegables

| Componente | Imagen / build | Puerto | Expuesto |
|---|---|---|---|
| `gateway` | `Backend/Dockerfile` con `SERVICE=gateway` | 3000 | Sí, único punto público |
| `catalog` | `Backend/Dockerfile` con `SERVICE=catalog` | 3001 | No, red interna |
| `orders` | `Backend/Dockerfile` con `SERVICE=orders` | 3002 | No, red interna |
| `security` | `microservices/security/security-service/Dockerfile` | 8000 | No, red interna |
| `security-db` | `postgres:16-alpine` | 5432 | No, red interna |
| Frontend | Aún sin contenedor | 5173 en desarrollo | N/A |
| n8n | Instalación local de evaluación | — | No |

---

## 3. Docker Compose

El archivo es [`Backend/docker-compose.yml`](../Backend/docker-compose.yml).

```bash
cd Backend
cp .env.example .env
# Define las variables obligatorias (ver sección 4)
docker compose up --build
```

Servicios definidos: `security-db`, `security`, `gateway`, `catalog` y `orders`. Solo el gateway publica un puerto al host.

### Limitaciones conocidas

1. **Contexto de build de `security`:** el compose usa `context: ../security/security-service`, pero el servicio vive en `microservices/security/security-service`. Mientras esa ruta no se corrija en el código, el build de `security` falla.
2. **Bases de catálogo y pedidos:** el compose solo crea `security_db`. `catalog_db` y `orders_db` deben existir en un PostgreSQL accesible mediante `CATALOG_DATABASE_URL` y `ORDERS_DATABASE_URL`.
3. **Deltas de datos:** hasta aplicar [`data-contracts.md`](data-contracts.md) §5, las rutas reales de catálogo y pedidos pueden fallar por columnas faltantes.
4. **Frontend:** no tiene Dockerfile ni servicio en el compose; se ejecuta con Vite.
5. **n8n:** no forma parte del despliegue. Su diseño está en [`automation.md`](automation.md) y su instalación local en `infra/n8n/`; no se publica.
6. **CI/CD:** no hay workflow de despliegue; la propuesta está en [`testing.md`](testing.md) §6.

> Estas limitaciones son de infraestructura. Corregirlas requiere cambios de código o del compose, fuera del alcance de la documentación.

---

## 4. Variables y secretos

| Variable | Obligatoria en Compose | Para qué |
|---|---|---|
| `SECURITY_DB_PASSWORD` | Sí | Contraseña de `security_db`. |
| `JWT_PRIVATE_KEY` | Sí | Firmar tokens en `security`. |
| `CATALOG_DATABASE_URL` | Sí | Conexión de catálogo. |
| `ORDERS_DATABASE_URL` | Sí | Conexión de pedidos. |
| `INTERNAL_SERVICE_TOKEN` | Sí | Rutas internas entre servicios. |
| `JWT_ISSUER` | No (tiene valor) | Emisor esperado. |
| `JWT_AUDIENCE` | No (tiene valor) | Audiencia esperada. |
| `CORS_ORIGINS` | No (tiene valor) | Origen del frontend. |
| `RATE_LIMIT_MAX` | No | Límite del gateway. |
| `LOG_LEVEL` | No | Nivel de logs. |

Reglas:

- Los `.env` **no se versionan**; solo `.env.example`.
- No se reutilizan credenciales entre servicios.
- `JWT_PRIVATE_KEY` y `SECURITY_DB_PASSWORD` son secretos reales en demo.
- No se imprimen tokens, contraseñas ni cuerpos completos en logs.

---

## 5. Bases de datos y migraciones

| Base | Responsable | Cómo se crea |
|---|---|---|
| `security_db` | Equipo de seguridad | `security-db` en Compose + migraciones Alembic. |
| `catalog_db` | Equipo de datos | [`Databases/init/003_catalog_db.sql`](../Databases/init/003_catalog_db.sql) + deltas. |
| `orders_db` | Equipo de datos | [`Databases/init/004_orders_db.sql`](../Databases/init/004_orders_db.sql) + deltas. |

Migraciones de seguridad:

```bash
cd microservices/security/security-service
alembic upgrade head
```

Los seeds están en [`Databases/seeds/`](../Databases/seeds/). El esquema y las migraciones de catálogo y pedidos son propiedad del equipo de datos; el backend no los diseña por su cuenta (ADR-0004).

---

## 6. Checklist previo a la demo

- [ ] Variables obligatorias definidas en `.env`.
- [ ] `security_db` creada y migrada.
- [ ] `catalog_db` y `orders_db` creadas con los deltas aplicados.
- [ ] Gateway responde `/health`.
- [ ] Catálogo y pedidos responden `/health`.
- [ ] Seguridad responde `/health` y JWKS.
- [ ] Login y refresh funcionan contra la base real.
- [ ] Frontend apunta al gateway correcto.
- [ ] Logs sin secretos ni datos personales.
- [ ] n8n no está expuesto.
- [ ] Se conoce la limitación del contexto de build de `security`.

---

## 7. Demo o producción

Antes de publicar:

1. Elegir proveedor y dominio.
2. Configurar HTTPS y un proxy inverso.
3. Guardar secretos en el gestor del proveedor, no en el repositorio.
4. Definir backups de las tres bases.
5. Configurar logs y alertas.
6. Revisar [`security.md`](security.md) y los controles de exposición.
7. Documentar el procedimiento de rollback.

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
- [`Backend/docker-compose.yml`](../Backend/docker-compose.yml)
- [`Backend/.env.example`](../Backend/.env.example)
- [`microservices/security/security-service/Dockerfile`](../microservices/security/security-service/Dockerfile)

---

**Última actualización:** 2026-12-05
