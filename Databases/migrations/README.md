# Migraciones (Databases/migrations)

Fuente de verdad del esquema base por servicio: `Databases/init/*.sql`.
Las migraciones de contrato son incrementales, transaccionales y repetibles.

## Aplicación

- En instalaciones nuevas, `infra/docker/initdb/00-init.sh` ejecuta 007 y 008 después
  de crear los esquemas base y antes de cargar los seeds.
- En una base existente, revisar primero el entorno y respaldar los datos. Ejecutar cada
  archivo con `psql -v ON_ERROR_STOP=1 -U <usuario> -d postgres -f <archivo>`. Ambos usan
  `\connect` para seleccionar su base y no eliminan datos.
- `007` crea el stock faltante en cero y genera slugs únicos para familias existentes.
  Los registros existentes no reciben inventario ficticio.
- `008` alinea número de pedido y estados; los estados históricos `pagado_simulado` y
  `cancelado` se convierten a `paid` y `cancelled`. También crea un estado inicial para
  pedidos existentes que aún no tengan filas de historial.
- Validar una base desechable recién inicializada con
  `Databases/tests/validate_backend_contract.sql`. No ejecutar la validación del seed
  contra una base con catálogo adicional o inventario operativo.

No ejecutar migraciones alternativas marcadas incompatibles con el backend actual.

## Orders (históricas / de alineación)
- `001_agregar_manager_y_permisos.sql` — legacy/seguridad (histórico; revisar antes de aplicar).
- `004_alinear_estados_pedidos.sql` / `005_alinear_estados_pedidos.sql` — alinean estados de pedido al modelo `paid/preparing/shipped/delivered/cancelled`.
- `006_orders_codigo_schema.sql` — **alineación requerida por `Backend/services/orders`**: agrega `pedidos.numero_pedido`, `pedidos.cliente_email`, tablas `order_status_history`, `idempotency_keys`, `audit_events` y normaliza CHECK/default de estados. Idempotente en lo posible (para DB existente).
- `008_orders_backend_contract.sql` — garantiza de forma repetible las columnas, estados, historial, idempotencia y auditoría requeridos por el backend.

> Instalación nueva: `Databases/init/004_orders_db.sql` incluye el esquema base; 008 aplica la misma alineación que se usa en bases existentes.

## Catalog

- `007_catalog_backend_contract.sql` — agrega `presentaciones.stock`, `familias_olfativas.slug/activa` y `audit_events` en `catalog_db`.

## Migraciones alternativas — NO APLICAR con el backend actual
- `002_agregar_inventario.sql` — alternativa (tabla `inventario`). **NO aplicar**: el backend actual usa `presentaciones.stock`.
- `003_agregar_calidades.sql` — alternativa (`calidades`/`calidad_id`). **NO aplicar**: incompatible con backend actual.

Las seeds `Databases/seeds/004_inventario.sql` y `005_calidades.sql` dependen de estas migraciones alternativas; tampoco deben ejecutarse en entornos del código actual.

## Automation (read-only)
- `automation/001_catalog_automation_readonly.sql`
- `automation/002_orders_automation_readonly.sql`
Ver `automation/README.md`.
