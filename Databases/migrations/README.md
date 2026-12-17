# Migraciones (Databases/migrations)

Fuente de verdad de esquema por servicio: `Databases/init/*.sql` (fresh install / Docker init).
Las migraciones aquí son deltas incrementales para DBs existentes.

## Orders (canónicas / relevantes)
- `001_agregar_manager_y_permisos.sql` — legacy/seguridad (histórico; revisar antes de aplicar).
- `004_alinear_estados_pedidos.sql` / `005_alinear_estados_pedidos.sql` — alinean estados de pedido al modelo `paid/preparing/shipped/delivered/cancelled`.
- `006_orders_codigo_schema.sql` — **alineación requerida por `Backend/services/orders`**: agrega `pedidos.numero_pedido`, `pedidos.cliente_email`, tablas `order_status_history`, `idempotency_keys`, `audit_events` y normaliza CHECK/default de estados. Idempotente en lo posible (para DB existente).
- `008_catalogo_imagenes.sql` — asigna `productos.url_imagen` a las imágenes estáticas del catálogo (`/images/<marca>/<producto>.jpeg`, archivos en `Frontend/public/images`). Idempotente.

> Fresh install: `Databases/init/004_orders_db.sql` ya incluye el esquema canónico esperado por el código actual.

## Catalog — PROPUESTAS / NO APLICAR con el backend actual
- `002_agregar_inventario.sql` — alternativa (tabla `inventario`). **NO aplicar**: el backend actual usa `presentaciones.stock`.
- `003_agregar_calidades.sql` — alternativa (`calidades`/`calidad_id`). **NO aplicar**: incompatible con backend actual.

Las seeds `Databases/seeds/004_inventario.sql` y `005_calidades.sql` dependen de estas migraciones alternativas; tampoco deben ejecutarse en entornos del código actual.

## Automation (read-only)
- `automation/001_catalog_automation_readonly.sql`
- `automation/002_orders_automation_readonly.sql`
Ver `automation/README.md`.
