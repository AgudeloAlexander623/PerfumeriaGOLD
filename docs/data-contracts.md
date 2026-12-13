# Contrato de datos — catálogo y pedidos

| Campo | Valor |
|---|---|
| Estado | Aceptado; migraciones PostgreSQL 007 y 008 preparadas |
| Fecha | 2026-12-02 |
| Decisión | [ADR-0004](adr/0004-propiedad-datos.md), Opción C |
| Dueño del esquema | Equipo de base de datos |
| Consumidores | `catalog-service`, `order-service` |
| Alcance | `catalog_db` y `orders_db` (no incluye `security_db`) |

## 1. Reglas del contrato

- El esquema y las migraciones son propiedad del equipo de base de datos.
- El backend **no** crea tablas, columnas, índices ni migraciones en tiempo de ejecución.
- Cada servicio usa su propia cadena `DATABASE_URL`; `catalog` no consulta `orders_db` y viceversa.
- Todo acceso pasa por repositorios con SQL parametrizado; ninguna ruta construye SQL.
- `usuario_id` y `presentacion_id` son referencias lógicas entre bases de datos y no tienen FK física.
- Las fechas se guardan como `TIMESTAMPTZ` y se exponen como ISO 8601 en UTC.
- Los montos usan `NUMERIC(12,2)` en la BD y se convierten a número entero de pesos COP en la API.
- Los identificadores son UUID generados con `gen_random_uuid()`.
- La auditoría y las claves de idempotencia se escriben en la misma transacción que la acción.

## 2. `catalog_db`

### 2.1 `marcas`

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `nombre` | `VARCHAR(100)` | NOT NULL, UNIQUE |
| `slug` | `VARCHAR(120)` | NOT NULL, UNIQUE |
| `activa` | `BOOLEAN` | NOT NULL, DEFAULT TRUE |

Operaciones: listar activas, listar todas (admin), crear, editar y desactivar. No hay borrado físico.

### 2.2 `familias_olfativas`

| Columna | Tipo | Regla | Delta |
|---|---|---|---|
| `id` | `UUID` | PK | — |
| `nombre` | `VARCHAR(80)` | NOT NULL, UNIQUE | — |
| `slug` | `VARCHAR(120)` | NOT NULL, UNIQUE | Migración 007 |
| `activa` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | Migración 007 |

Se exponen públicamente como `categories`. El backend ya lee y escribe `slug` y `activa`; sin el delta, las consultas de categorías fallan.

### 2.3 `productos`

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `marca_id` | `UUID` | FK a `marcas(id)` |
| `familia_olfativa_id` | `UUID` | FK a `familias_olfativas(id)` |
| `nombre` | `VARCHAR(150)` | NOT NULL |
| `slug` | `VARCHAR(170)` | NOT NULL, UNIQUE |
| `descripcion` | `TEXT` | NULL |
| `genero` | `VARCHAR(10)` | CHECK `hombre`, `mujer`, `unisex` |
| `url_imagen` | `VARCHAR(500)` | NULL |
| `activo` | `BOOLEAN` | NOT NULL, DEFAULT TRUE |
| `creado_en` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |
| `actualizado_en` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

La API usa `female`, `male`, `unisex`; el repositorio traduce a `mujer`, `hombre`, `unisex`.

### 2.4 `presentaciones`

| Columna | Tipo | Regla | Delta |
|---|---|---|---|
| `id` | `UUID` | PK | — |
| `producto_id` | `UUID` | FK a `productos(id)` ON DELETE CASCADE | — |
| `sku` | `VARCHAR(50)` | NOT NULL, UNIQUE | — |
| `tamano_ml` | `INT` | CHECK `> 0` | — |
| `precio_cop` | `NUMERIC(12,2)` | CHECK `>= 0` | — |
| `stock` | `INT` | NOT NULL, DEFAULT `0`, CHECK `>= 0` | Migración 007 |
| `activa` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | — |

Restricción: `UNIQUE (producto_id, tamano_ml)`.

Sin `stock`, el carrito no puede validar disponibilidad ni el checkout puede reservar. El delta debe incluir `stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0)`.

### 2.5 `audit_events` en `catalog_db`

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `actor_id` | `UUID` | NOT NULL |
| `action` | `VARCHAR(50)` | NOT NULL |
| `entity` | `VARCHAR(50)` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `summary` | `TEXT` | NOT NULL |
| `ip` | `INET` o `VARCHAR(45)` | NULL |
| `user_agent` | `TEXT` | NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

Índice sugerido: `(created_at DESC)`, `(actor_id)`, `(entity, entity_id)`.

## 3. `orders_db`

### 3.1 `direcciones`

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `usuario_id` | `UUID` | NOT NULL, referencia lógica |
| `nombre_destinatario` | `VARCHAR(150)` | NOT NULL |
| `telefono` | `VARCHAR(20)` | NOT NULL |
| `departamento` | `VARCHAR(80)` | NOT NULL |
| `ciudad` | `VARCHAR(80)` | NOT NULL |
| `direccion` | `VARCHAR(200)` | NOT NULL |
| `referencias` | `TEXT` | NULL |
| `es_principal` | `BOOLEAN` | NOT NULL, DEFAULT FALSE |
| `creado_en` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

El backend garantiza una sola dirección principal por usuario al crear o editar con `primary = true`.

### 3.2 `carritos` e `items_carrito`

`carritos`: `id UUID PK`, `usuario_id UUID NOT NULL UNIQUE`, `actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()`.

`items_carrito`: `id UUID PK`, `carrito_id UUID FK`, `presentacion_id UUID` lógico, `cantidad INT CHECK (> 0)`, `UNIQUE (carrito_id, presentacion_id)`.

El carrito guarda solo presentación y cantidad; el precio y el stock se recalculan contra `catalog` en cada lectura.

### 3.3 `pedidos`

| Columna | Tipo | Regla | Delta |
|---|---|---|---|
| `id` | `UUID` | PK | — |
| `usuario_id` | `UUID` | NOT NULL, referencia lógica | — |
| `numero_pedido` | `VARCHAR(40)` | NOT NULL, UNIQUE | Migración 008 |
| `cliente_email` | `VARCHAR(255)` | NULL | Migración 008 |
| `estado` | `VARCHAR(20)` | CHECK de estados | Migración 008 |
| `total_cop` | `NUMERIC(12,2)` | CHECK `>= 0` | — |
| `envio_nombre_destinatario` | `VARCHAR(150)` | NOT NULL | — |
| `envio_telefono` | `VARCHAR(20)` | NOT NULL | — |
| `envio_departamento` | `VARCHAR(80)` | NOT NULL | — |
| `envio_ciudad` | `VARCHAR(80)` | NOT NULL | — |
| `envio_direccion` | `VARCHAR(200)` | NOT NULL | — |
| `envio_referencias` | `TEXT` | NULL | — |
| `creado_en` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | — |

CHECK de estado requerido:

```sql
CHECK (estado IN (
  'paid', 'preparing', 'shipped', 'delivered', 'cancelled'
))
```

Los estados almacenados y expuestos por el backend son `paid`, `preparing`, `shipped`, `delivered` y `cancelled`.

### 3.4 `items_pedido`

Copia inmutable del ítem: `id UUID PK`, `pedido_id UUID FK ON DELETE CASCADE`, `presentacion_id UUID` lógico, `nombre_producto VARCHAR(150)`, `nombre_marca VARCHAR(100)`, `tamano_ml INT`, `precio_unitario_cop NUMERIC(12,2)`, `cantidad INT CHECK (> 0)`.

Los precios y nombres se copian en el checkout; un cambio posterior de catálogo no altera el pedido.

### 3.5 `pagos`

`id UUID PK`, `pedido_id UUID NOT NULL UNIQUE FK`, `metodo VARCHAR(20) DEFAULT 'simulado'`, `estado VARCHAR(30) DEFAULT 'aprobado_simulado'`, `monto_cop NUMERIC(12,2)`, `creado_en TIMESTAMPTZ`.

El pago es simulado en la beta; no hay integración con pasarela.

### 3.6 `order_status_history` (delta en `orders_db`)

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `pedido_id` | `UUID` | NOT NULL, FK a `pedidos(id)` ON DELETE CASCADE |
| `estado` | `VARCHAR(20)` | NOT NULL, mismo CHECK que `pedidos.estado` |
| `creado_en` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

Índice sugerido: `(pedido_id, creado_en ASC)`.

### 3.7 `idempotency_keys` (delta en `orders_db`)

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `UUID` | PK |
| `scope` | `VARCHAR(120)` | NOT NULL |
| `key` | `VARCHAR(120)` | NOT NULL; UUID validado por la API |
| `body_hash` | `VARCHAR(64)` | NOT NULL |
| `status` | `VARCHAR(20)` | NOT NULL, `pending` o `completed` |
| `response_json` | `JSONB` | NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |
| `completed_at` | `TIMESTAMPTZ` | NULL |

Restricción: `UNIQUE (scope, key)`. Índice sugerido: `(created_at)` para la purga de 24 horas.

Scopes usados por el backend:

- `orders:create:<usuario_id>` para el checkout.
- `cart:merge:<usuario_id>` para fusionar el carrito de invitado.

Semántica:

1. `INSERT ... ON CONFLICT DO NOTHING` reclama la clave como `pending`.
2. Misma clave y mismo `body_hash` con estado `pending` devuelve `409 IDEMPOTENCY_CONFLICT` (operación en curso).
3. Misma clave y distinto `body_hash` devuelve `409 IDEMPOTENCY_CONFLICT`.
4. Al terminar, se guarda la respuesta y se marca `completed`.
5. Un reintento con estado `completed` devuelve `response_json` sin repetir la acción.
6. Si la transacción falla, la fila `pending` se revierte con ella.

### 3.8 `audit_events` en `orders_db`

Misma forma que en `catalog_db`, sin `ip`/`user_agent` en la versión actual del repositorio:

`id`, `actor_id`, `action`, `entity`, `entity_id`, `summary`, `created_at`.

Acciones registradas: `ADDRESS_CREATED`, `ADDRESS_UPDATED`, `ORDER_CREATED`, `ORDER_STATUS_CHANGED`.

## 4. Operaciones por servicio

### `catalog-service`

| Operación | Tablas | Transacción |
|---|---|---|
| Listar y filtrar productos | `productos`, `marcas`, `familias_olfativas`, `presentaciones` | No |
| Detalle de producto | Igual que el listado | No |
| Listar marcas y categorías | `marcas`, `familias_olfativas` | No |
| Crear o editar producto | `productos`, `presentaciones`, `audit_events` | Sí |
| Crear o editar marca/categoría | `marcas`, `familias_olfativas`, `audit_events` | Sí |
| Entregar presentaciones a `orders` | `presentaciones`, `productos`, `marcas` | No |
| Reservar stock | `presentaciones`, `audit_events` | Sí |
| Liberar stock | `presentaciones`, `audit_events` | Sí |
| Consultar auditoría | `audit_events` | No |

### `order-service`

| Operación | Tablas | Transacción |
|---|---|---|
| Leer carrito | `carritos`, `items_carrito` | No |
| Agregar, editar o eliminar ítem | `carritos`, `items_carrito` | Sí |
| Fusionar carrito | `carritos`, `items_carrito`, `idempotency_keys` | Sí |
| Gestionar direcciones | `direcciones`, `audit_events` | Sí |
| Checkout | `idempotency_keys`, `pedidos`, `items_pedido`, `pagos`, `order_status_history`, `items_carrito`, `audit_events` | Sí |
| Historial y detalle | `pedidos`, `items_pedido`, `pagos`, `order_status_history` | No |
| Administración y cambio de estado | `pedidos`, `order_status_history`, `audit_events` | Sí |
| Consultar auditoría | `audit_events` | No |

El stock se descuenta en `catalog_db` mediante las rutas internas. Si la transacción de `orders_db` falla después de reservar, el backend llama a la compensación `POST /internal/v1/stock/releases`; un fallo de compensación se registra en logs y requiere revisión operativa.

## 5. Deltas cubiertos por las migraciones 007/008

Las migraciones 007 y 008 alinean bases existentes con el backend. Los objetos de pedidos
ya estaban presentes en la instalación nueva (`init/004_orders_db.sql`) y en la migración
histórica 006; la 008 los reconcilia sin depender de que esa migración se haya ejecutado.
Para pedidos heredados sin historial, la 008 registra su estado actual con la fecha original
de creación como evento inicial.
El inventario preexistente se inicializa conservadoramente en cero: no se inventan
existencias para datos ya cargados. El seed de demostración asigna 20 unidades por
presentación únicamente cuando crea una fila nueva.

| # | Base | Objeto | Cambio |
|---|---|---|---|
| 1 | `catalog_db` | `presentaciones` | `stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0)`. |
| 2 | `catalog_db` | `familias_olfativas` | `slug VARCHAR(120) NOT NULL UNIQUE` y `activa BOOLEAN NOT NULL DEFAULT TRUE`; slug de respaldo sin colisiones. |
| 3 | `catalog_db` | `audit_events` | Tabla e índices para auditoría del catálogo. |
| 4 | `orders_db` | `pedidos` | `numero_pedido VARCHAR(40) NOT NULL UNIQUE` y `cliente_email VARCHAR(255)`. |
| 5 | `orders_db` | `pedidos` | CHECK con estados canónicos en inglés; normaliza estados históricos equivalentes. |
| 6 | `orders_db` | `order_status_history` | Tabla, CHECK e índice `(pedido_id, creado_en)`. |
| 7 | `orders_db` | `idempotency_keys` | Tabla, `UNIQUE (scope, key)`, CHECK e índice de purga. |
| 8 | `orders_db` | `audit_events` | Tabla e índices para auditoría de pedidos. |

`infra/docker/initdb/00-init.sh` ejecuta estas migraciones en nuevas instalaciones. Para una
base ya inicializada, deben aplicarse explícitamente según `Databases/migrations/README.md`.
La validación de estructura y seed está en `Databases/tests/validate_backend_contract.sql`.

## 6. Reglas de seguridad y consistencia

- El `usuario_id` sale del claim `sub` del access token; se ignora cualquier valor del cuerpo o de la URL.
- Las rutas internas exigen `x-internal-token` y no se publican a través del gateway.
- El gateway elimina `x-internal-token` antes de reenviar peticiones.
- El backend no expone `usuario_id`, `body_hash` ni detalles de SQL en las respuestas.
- Un pedido ajeno responde `404`, no `403`, para no confirmar su existencia.
- El cambio de estado usa bloqueo `FOR UPDATE` y `expectedStatus` para evitar carreras.
- Los precios y totales siempre se recalculan en el servidor; el cliente no los envía.

## 7. Referencias

- [ADR-0004 — Propiedad de datos](adr/0004-propiedad-datos.md)
- [ADR-0005 — Comunicación interna](adr/0005-comunicacion-interna.md)
- [ADR-0006 — Errores, paginación e idempotencia](adr/0006-errores-paginacion-idempotencia.md)
- [Contrato de catálogo](api/catalog.openapi.yaml)
- [Contrato de pedidos](api/orders.openapi.yaml)
- [Esquemas base](../Databases/init/003_catalog_db.sql) y [pedidos](../Databases/init/004_orders_db.sql)
