# Despliegue — Perfumes GOLD

> **Estado:** actualizado (2026-12-13). Describe el Compose local canónico, las verificaciones de CI y los requisitos aún pendientes para la demo pública.
> **Alcance:** Docker Compose local, variables, secretos, bases de datos y checklist previo a la demo.
> **Relacionados:** [`getting-started.md`](getting-started.md), [`architecture.md`](architecture.md), [`security.md`](security.md), [`automation.md`](automation.md).

---

## 1. Entornos

| Entorno | Uso | Estado |
|---|---|---|
| Local sin Docker | Desarrollo diario con Node, Python y PostgreSQL local. | Disponible |
| Docker Compose | Levantar frontend, gateway, servicios y las tres bases. | Disponible para desarrollo local |
| Demo / producción | URL pública HTTPS, proveedor y dominio por definir. | Requerido para cumplir I-01; pendiente |

El stack puede verificarse localmente; la beta no cumple el criterio I-01 hasta que exista una URL pública HTTPS.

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

### Limitaciones conocidas

1. **Compose backend-only:** [`Backend/docker-compose.yml`](../Backend/docker-compose.yml) es una alternativa parcial; para el stack completo usa el Compose raíz.
2. **Volúmenes existentes:** los scripts de inicialización de PostgreSQL solo corren al crear un volumen nuevo. Aplica explícitamente los deltas de [`data-contracts.md`](data-contracts.md) en bases ya existentes.
3. **Demo pública:** proveedor, dominio, HTTPS y publicación segura de servicios aún deben configurarse. El Compose raíz es para desarrollo/CI, no debe publicarse directamente.
4. **n8n:** no forma parte del despliegue. Su diseño está en [`automation.md`](automation.md) y su instalación local en `infra/n8n/`; no se publica.
5. **CI/CD:** [`ci.yml`](../.github/workflows/ci.yml) valida código, OpenAPI y arranque del Compose; no hay workflow de despliegue continuo.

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
- [ ] n8n no está expuesto.
- [ ] El puerto de `security` solo se publica en desarrollo local, no en producción.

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
- [`docker-compose.yml`](../docker-compose.yml)
- [`.env.example`](../.env.example)
- [`microservices/security/security-service/Dockerfile`](../microservices/security/security-service/Dockerfile)

---

**Última actualización:** 2026-12-13
