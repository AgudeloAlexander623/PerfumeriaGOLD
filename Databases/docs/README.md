# Bases de datos — Perfumes GOLD

> **Estado:** esquemas completos; deltas de integración pendientes de aplicar en PostgreSQL.
> **Dueño del esquema:** equipo de base de datos.
> **Relacionados:** [`docs/data-contracts.md`](../../docs/data-contracts.md), [ADR-0004](../../docs/adr/0004-propiedad-datos.md), [`docs/architecture.md`](../../docs/architecture.md).
>
> **Bitácoras:** [`bitacora_Alex.md`](bitacora_Alex.md) y [`bitacora.angel.md`](bitacora.angel.md) son notas de los programadores. **No se editan desde la documentación.**

---

## 1. Propósito

Concentrar los scripts de creación, migración y datos de ejemplo de las tres bases del proyecto. El backend **no diseña el esquema**: lo consume mediante SQL parametrizado y respeta la propiedad de datos de [ADR-0004](../../docs/adr/0004-propiedad-datos.md).

## 2. Bases y responsabilidad

| Base | Servicio dueño | Contenido |
|---|---|---|
| `security_db` | `security-service` | Usuarios, roles, sesiones, refresh tokens y auditoría. |
| `catalog_db` | `catalog-service` | Marcas, familias olfativas, productos y presentaciones. |
| `orders_db` | `order-service` | Direcciones, carrito, pedidos, ítems y pagos. |

No hay tablas ni joins compartidos entre bases.

## 3. Estructura

| Ruta | Qué contiene |
|---|---|
| [`init/001_crear_bases_de_datos.sql`](../init/001_crear_bases_de_datos.sql) | Creación de las tres bases. |
| [`init/002_security_db.sql`](../init/002_security_db.sql) | Esquema de seguridad. |
| [`init/003_catalog_db.sql`](../init/003_catalog_db.sql) | Esquema de catálogo. |
| [`init/004_orders_db.sql`](../init/004_orders_db.sql) | Esquema de pedidos. |
| [`migrations/001_agregar_manager_y_permisos.sql`](../migrations/001_agregar_manager_y_permisos.sql) | Rol manager y permisos. |
| [`seeds/001_roles.sql`](../seeds/001_roles.sql) | Roles `cliente` y `admin`. |
| [`seeds/002_catalogo.sql`](../seeds/002_catalogo.sql) | Catálogo de ejemplo. |
| [`seeds/003_permisos.sql`](../seeds/003_permisos.sql) | Permisos por rol. |

## 4. Orden de ejecución

1. `init/001_crear_bases_de_datos.sql`.
2. `init/002_security_db.sql`.
3. `init/003_catalog_db.sql`.
4. `init/004_orders_db.sql`.
5. `migrations/001_agregar_manager_y_permisos.sql`.
6. Seeds `001`, `002` y `003`.

`security_db` también se crea desde Docker Compose y se migra con Alembic. No mezclar ambos caminos sin revisar el estado de la base.

## 5. Diagramas ER

Los diagramas están en [`docs/diagrams/`](../../docs/diagrams/):

- [`er-security_db.drawio`](../../docs/diagrams/er-security_db.drawio)
- [`er-catalog_db.drawio`](../../docs/diagrams/er-catalog_db.drawio)
- [`er-orders_db.drawio`](../../docs/diagrams/er-orders_db.drawio)

## 6. Estado y deltas pendientes

Los esquemas están completos, pero [`data-contracts.md`](../../docs/data-contracts.md) §5 registra los cambios que la base debe aplicar antes de operar contra PostgreSQL real:

- `stock` en presentaciones.
- `slug` y `activa` en familias olfativas.
- Columnas de pedidos (`numero_pedido`, `cliente_email`).
- Historial de estados.
- Idempotencia.
- Auditoría.

Mientras esos deltas no se apliquen, las pruebas unitarias usan repositorios falsos y un checkout real puede fallar.

## 7. Reglas

- El esquema y las migraciones los administra el equipo de datos.
- El backend no crea tablas ni ejecuta DDL en producción.
- Cada servicio usa su propia credencial; sin acceso cruzado.
- Los seeds son idempotentes cuando el script lo indica.
- No se versionan contraseñas ni datos personales reales.
- Las bitácoras de este directorio no se editan desde la documentación.

## 8. Referencias

- [`docs/data-contracts.md`](../../docs/data-contracts.md)
- [ADR-0004 — Propiedad de datos](../../docs/adr/0004-propiedad-datos.md)
- [`docs/architecture.md`](../../docs/architecture.md) §4
- [`docs/deployment.md`](../../docs/deployment.md) §5
- [`docs/getting-started.md`](../../docs/getting-started.md) §6

---

**Última actualización:** 2026-12-05
