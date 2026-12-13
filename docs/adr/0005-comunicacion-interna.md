# ADR-0005 — Comunicación interna `orders` → `catalog`

| Campo | Valor |
|---|---|
| Estado | Aceptado |
| Fecha | 2026-12-13 |
| Decisores | Equipo del proyecto |
| Relacionados | CU-11, CU-12, CU-17, [`architecture.md`](../architecture.md) §5 |

## Contexto

`order-service` necesita consultar a `catalog-service` para:

- Revalidar que una presentación existe, está activa y tiene stock (CU-11).
- Obtener precio y stock actuales al ver el carrito (CU-12).
- Revalidar precio y stock al crear el pedido (CU-17).
- Descontar stock durante el checkout (CU-17).

`order-service` ya consume directamente a `catalog-service` por la red privada de Docker. El cliente usa `CATALOG_SERVICE_URL`, autentica las llamadas con `x-internal-token` y aplica un timeout configurable. La reserva y liberación de stock son operaciones de escritura y no deben repetirse automáticamente.

## Decisión

**Se acepta la Opción A: comunicación directa por la red interna.** La selección fue aprobada explícitamente por el responsable del proyecto el 2026-12-13.

### Opción A — Red interna directa (aceptada)

`order-service` llama a `catalog-service` por su nombre de servicio en la red de Docker o del proveedor.

| Ventajas | Desventajas |
|---|---|
| Menos latencia y menos saltos | Requiere red interna y resolución de nombres |
| El gateway no se convierte en cuello de botella | Hay que mantener autenticación entre servicios |
| Separa tráfico externo de tráfico interno | Requiere timeout y manejo explícito de fallos |

### Opción B — A través del gateway (descartada)

`order-service` llama al gateway y este enruta a `catalog-service`.

| Ventajas | Desventajas |
|---|---|
| Un solo punto de entrada y de validación | El gateway se vuelve crítico para el negocio interno |
| Menos configuración de red | Agrega latencia y acopla el tráfico interno al público |
| Reutiliza el enrutamiento existente | Complica la autenticación servicio-a-servicio |

## Condiciones de implementación

La implementación de la opción aceptada cumple estas condiciones:

- `catalog-service` no se expone a internet; solo es accesible desde la red interna.
- `orders` y `catalog` comparten la red privada `app`; no publican sus puertos al host en el Compose raíz.
- Las llamadas usan `CATALOG_SERVICE_URL`, `x-internal-token` y timeout predeterminado de 3000 ms (`CATALOG_TIMEOUT_MS`).
- No se hacen reintentos automáticos. En particular, reserva y liberación de stock no se reintentan sin idempotencia.
- Los errores de `catalog` se traducen a `503` o `409` según el caso, sin filtrar detalles internos.

## Consecuencias

- `order-service` usa un cliente HTTP directo con timeout y manejo de errores.
- El checkout debe ser transaccional en `orders_db` y compensar si falla el descuento de stock.
- La disponibilidad de `catalog` afecta el carrito y el checkout; se debe informar con `503`.
- La auditoría permanece en cada servicio. La agregación pública de auditoría (CU-23) no está implementada y queda fuera de esta decisión.

## Pendientes

- Gestionar la rotación del secreto interno fuera del repositorio.
- Mantener sincronizados el timeout y la topología de red si cambia el despliegue.

## Referencias

- [CU-11 — Agregar al carrito](../use-cases/cu-11-agregar-al-carrito.md)
- [CU-12 — Ver carrito](../use-cases/cu-12-ver-carrito.md)
- [CU-17 — Checkout simulado](../use-cases/cu-17-checkout-simulado.md)
- [`docs/PLAN.md`](../PLAN.md) §7
