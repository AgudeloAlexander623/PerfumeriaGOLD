# Contratos de flujos de automatización (A-01..A-05)

Define contratos de entrada/salida, umbrales y endpoints de lectura para los flujos de automatización. Todos los flujos son **solo lectura** (`effect: "none"`).

## Reglas comunes

- Validar payloads primero con el validador de automatización (`POST /api/v1/automation/validate/*`).
- Sin PII, secretos, tokens ni direcciones completas en reportes.
- Los endpoints de lectura marcados como **por confirmar** son placeholders hasta cerrar contratos/OpenAPI.
- Ante error de validación: no ejecutar el paso de lectura.

## A-01 Salud de servicios

- Disparador: cada 15 minutos
- Validador: `POST /api/v1/automation/validate/health-check`
- Endpoints de lectura: `GET {GATEWAY_BASE_URL}/health`, `GET {CATALOG_BASE_URL}/health`, `GET {ORDERS_BASE_URL}/health`, `GET {SECURITY_BASE_URL}/health`
- Umbrales: timeout 5s por petición; el conjunto de objetivos debe ser único y estar en la lista permitida.
- Entrada (JSON):
```json
{
  "environment": "local",
  "requestedBy": "n8n-automation",
  "timeoutMs": 5000,
  "targets": [
    {"name": "gateway", "url": "http://localhost:3000/health"},
    {"name": "catalog", "url": "http://localhost:3001/health"},
    {"name": "orders", "url": "http://localhost:3002/health"},
    {"name": "security", "url": "http://localhost:8000/health"}
  ]
}
```
- Salida (JSON): validación normalizada (`flow=health-check`, `effect=none`, `report.critical=true`) + reporte de ejecución con estado por servicio.
- Plantilla de reporte: `A-01` = OK/fallo por servicio, latencia, timestamp, entorno.

## A-02 Bajo stock

- Disparador: diario 08:00 (America/Bogota)
- Validador: `POST /api/v1/automation/validate/stock-low`
- Endpoint de lectura (por confirmar): `GET {CATALOG_BASE_URL}/api/v1/products?lowStockOnly=true&threshold=<n>`
- Umbrales: `threshold` 1..500 (default 5), `limit` 1..200 (default 50).
- Entrada (JSON):
```json
{
  "environment": "local",
  "requestedBy": "n8n-automation",
  "threshold": 5,
  "limit": 50,
  "includeInactive": false
}
```
- Salida (JSON): validación normalizada (`flow=stock-low`) + lista agregada por producto/presentación.
- Plantilla de reporte: SKU/presentación, stock actual, umbral, fecha.

## A-03 Resumen de pedidos

- Disparador: diario 18:00 (America/Bogota)
- Validador: `POST /api/v1/automation/validate/orders-summary`
- Endpoint de lectura (por confirmar): `GET {ORDERS_BASE_URL}/api/v1/orders/summary?from=<iso>&to=<iso>&groupBy=day`
- Umbrales: rango máximo 31 días (`from <= to`).
- Entrada (JSON):
```json
{
  "environment": "local",
  "requestedBy": "n8n-automation",
  "from": "2026-04-20T00:00:00Z",
  "to": "2026-04-21T00:00:00Z",
  "groupBy": "day",
  "includeCancelled": true
}
```
- Salida (JSON): validación normalizada (`flow=orders-summary`) + totales agregados (conteos/montos por estado).
- Plantilla de reporte: periodo, total pedidos, total COP, desglose por estado (sin PII).

## A-04 Carritos abandonados

- Disparador: diario 09:00 (America/Bogota)
- Validador: `POST /api/v1/automation/validate/abandoned-carts`
- Endpoint de lectura (por confirmar): `GET {ORDERS_BASE_URL}/api/v1/carts/abandoned?olderThanHours=<n>&limit=<n>`
- Umbrales: `olderThanHours` 1..720 (default 24), `limit` 1..500 (default 100).
- Entrada (JSON):
```json
{
  "environment": "local",
  "requestedBy": "n8n-automation",
  "olderThanHours": 24,
  "limit": 100
}
```
- Salida (JSON): validación normalizada (`flow=abandoned-carts`) + conteos agregados.
- Plantilla de reporte: cantidad de carritos, antigüedad mínima, timestamp (sin IDs de usuario/correos).

## A-05 Calidad de catálogo

- Disparador: semanal lunes 08:30 (America/Bogota)
- Validador: `POST /api/v1/automation/validate/catalog-quality`
- Endpoint de lectura (por confirmar): `GET {CATALOG_BASE_URL}/api/v1/products/quality?limit=<n>`
- Umbrales: `limit` 1..500 (default 100); checks `missing_image`, `missing_description`, `no_active_variants`.
- Entrada (JSON):
```json
{
  "environment": "local",
  "requestedBy": "n8n-automation",
  "limit": 100,
  "checks": ["missing_image", "missing_description", "no_active_variants"]
}
```
- Salida (JSON): validación normalizada (`flow=catalog-quality`) + hallazgos agregados.
- Plantilla de reporte: conteo por tipo de hallazgo, muestra limitada, timestamp.

## Manejo de errores / sin datos

- Respuesta de validación 422: detener flujo, registrar error de validación, no llamar endpoint de lectura.
- Respuesta de lectura vacía: generar reporte “sin hallazgos” (no error).
- Timeout/falla 5xx: marcar ejecución fallida y reintentar según política n8n (máx. 2).
