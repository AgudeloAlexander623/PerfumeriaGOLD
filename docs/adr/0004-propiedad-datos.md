# ADR-0004 — Propiedad de datos y contrato backend–BD

| Campo | Valor |
|---|---|
| Estado | Aceptado (Opción C) |
| Fecha | 2026-11-10 |
| Actualizado | 2026-12-02 |
| Decisores | Equipo, responsable de base de datos |
| Relacionados | [`architecture.md`](../architecture.md) §4, CU-07 a CU-25, [`docs/PLAN.md`](../PLAN.md) §7 |

## Contexto

La base de datos es responsabilidad de otra persona del equipo. El backend necesita leer y escribir en `catalog_db` y `orders_db`, pero **no debe diseñar los esquemas por su cuenta**. Hoy el backend tiene instalados `prisma`, `@prisma/client`, `@prisma/adapter-pg` y `pg`, pero no existe un `schema.prisma` ni un contrato de acceso a datos.

`security_db` no entra en este ADR: es propiedad de `security-service` y su modelo se define en [ADR-0009](0009-sesiones-refresh-cookies.md). Este ADR cubre `catalog_db` y `orders_db`.

Esta decisión bloquea:

- El diseño de catálogo y pedidos.
- Los contratos OpenAPI de `catalog` y `orders`.
- El documento `data-contracts.md`.
- La utilidad real de las dependencias de Prisma y `pg`.

## Decisión

**Aceptada la Opción C.** La persona responsable de la base de datos mantiene el esquema y las migraciones de `catalog_db` y `orders_db`. El backend consume ese contrato mediante consultas SQL parametrizadas y una capa de repositorios construida sobre `pg`; no crea tablas, no ejecuta migraciones y no introduce un `schema.prisma` propio.

El contrato detallado —tablas, columnas, reglas, índices y deltas pendientes— vive en [`docs/data-contracts.md`](../data-contracts.md). Las opciones A, B y D se conservan abajo como registro de la evaluación.

### Opción A — Esquema propiedad de la BD, cliente Prisma consumido por el backend

La persona de BD diseña y mantiene el esquema y las migraciones. El backend solo consume el cliente Prisma generado.

| Ventajas | Desventajas |
|---|---|
| Respeta la propiedad de la BD | El backend depende de la generación del cliente |
| Tipado fuerte y migraciones controladas | Requiere coordinar versiones del esquema |
| Aprovecha Prisma ya instalado | Puede haber fricción si la BD cambia sin avisar |

### Opción B — El backend define el `schema.prisma`

El backend diseña las tablas y migraciones.

| Ventajas | Desventajas |
|---|---|
| Control total del modelo desde el código | **Viola la propiedad de la BD acordada** |
| Menos coordinación | Duplica responsabilidades y genera conflictos |

**Veredicto:** rechazada mientras la BD sea de otra persona.

### Opción C — Contrato SQL y capa de repositorios con `pg`

La persona de BD define tablas, vistas y funciones; el backend usa `pg` con consultas parametrizadas y una capa de repositorios.

| Ventajas | Desventajas |
|---|---|
| Contrato explícito y estable | Más código manual y menos tipado automático |
| La BD conserva el control del esquema | Hay que mantener tipos y mapeos a mano |
| `pg` ya está instalado | Las migraciones siguen siendo de la BD |

### Opción D — La BD expone una API de datos

La persona de BD publica endpoints y el backend consume esa API.

| Ventajas | Desventajas |
|---|---|
| Desacopla por completo | Agrega un servicio y latencia innecesarios para la beta |
| La BD controla todo el acceso | Excede el alcance de 3 semanas |

**Veredicto:** rechazada para la beta.

## Consecuencias

- El contrato de datos queda descrito en [`docs/data-contracts.md`](../data-contracts.md), incluidos los deltas que la BD debe aplicar antes de operar contra PostgreSQL real.
- Los contratos OpenAPI de catálogo y pedidos ya se escribieron en [`catalog.openapi.yaml`](../api/catalog.openapi.yaml) y [`orders.openapi.yaml`](../api/orders.openapi.yaml).
- Las pruebas unitarias usan repositorios y clientes falsos; las de integración necesitarán una base de datos con el contrato aplicado.
- Los snapshots de pedidos y la auditoría siguen siendo responsabilidad del backend, aunque las tablas las cree la BD.
- `prisma`, `@prisma/client` y `@prisma/adapter-pg` quedan sin uso en esta entrega; se pueden retirar cuando el equipo lo autorice.
- Cada servicio recibe su propia cadena `DATABASE_URL`; no hay acceso cruzado entre `catalog_db` y `orders_db`.

## Pendientes del dueño de la BD

- Aplicar los deltas listados en `docs/data-contracts.md` §5 (stock, slug/activa de familias, columnas de pedidos, historial de estados, idempotencia y auditoría).
- Definir el mecanismo de migraciones y versionado.
- Definir credenciales por servicio y permisos mínimos.
- Confirmar la retención de claves de idempotencia (propuesta: 24 horas).

## Referencias

- [`architecture.md`](../architecture.md) §4
- [`docs/PLAN.md`](../PLAN.md) §5, §7 y §9
- [Bitácora del backend](../../Backend/docs/Bitacora.alex.md)
- [CU-17 — Checkout simulado](../use-cases/cu-17-checkout-simulado.md)
