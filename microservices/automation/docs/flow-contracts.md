# Automation Flow Contracts (A-01..A-05)

This document defines input/output contracts, thresholds, and read endpoints for automation flows. All flows are **read-only** (`effect: "none"`).

## Common rules

- Validate payloads first with the automation validator (`POST /api/v1/automation/validate/*`).
- No PII, secrets, tokens, or full addresses in reports.
- Read endpoints marked **to confirm** are placeholders until OpenAPI/contracts are finalized.
- On validation error: do not execute read step.

## A-01 Service Health

- Trigger: every 15 minutes
- Validator endpoint: `POST /api/v1/automation/validate/health-check`
- Read endpoints: `GET {GATEWAY_BASE_URL}/health`, `GET {CATALOG_BASE_URL}/health`, `GET {ORDERS_BASE_URL}/health`, `GET {SECURITY_BASE_URL}/health`
- Thresholds: timeout 5s per request; target set must be unique and within allowed list.
- Input (JSON):
```json
{
  "requested_by": "n8n-automation",
  "trace_id": "a01-2026-12-09T10:00:00Z",
  "targets": ["gateway", "catalog", "orders", "security"]
}
```
- Output (report JSON):
```json
{
  "flow_id": "A-01",
  "status": "completed",
  "checked_at": "2026-12-09T10:00:00Z",
  "result_summary": {"healthy": 4, "unhealthy": 0},
  "effect": "none"
}
```
- Errors: validator `422`; read timeout/5xx -> flow `warning`/`error` with no retry side effects.

## A-02 Low Stock

- Trigger: daily
- Validator endpoint: `POST /api/v1/automation/validate/low-stock`
- Read endpoint (to confirm): `GET {GATEWAY_BASE_URL}/api/v1/products?limit={limit}`
- Thresholds: `threshold <= 5` default, `limit <= 100`, `MAX_PAGE_LIMIT` enforced by validator.
- Input (JSON):
```json
{
  "requested_by": "n8n-automation",
  "trace_id": "a02-2026-12-09",
  "threshold": 5,
  "limit": 50
}
```
- Output (report JSON):
```json
{
  "flow_id": "A-02",
  "status": "completed",
  "checked_at": "2026-12-09T08:00:00Z",
  "result_summary": {"threshold": 5, "low_stock_count": 2},
  "effect": "none"
}
```
- Errors: validator `422`; missing stock fields -> `warning` (contract/data delta pending).

## A-03 Orders Summary

- Trigger: daily
- Validator endpoint: `POST /api/v1/automation/validate/orders-summary`
- Read endpoint (to confirm): `GET {GATEWAY_BASE_URL}/api/v1/orders?date_from={date_from}&date_to={date_to}`
- Thresholds: `date_to >= date_from`; range `<= 90` days (`MAX_DATE_RANGE_DAYS`).
- Input (JSON):
```json
{
  "requested_by": "n8n-automation",
  "trace_id": "a03-2026-12-09",
  "date_from": "2026-12-08",
  "date_to": "2026-12-09"
}
```
- Output (report JSON):
```json
{
  "flow_id": "A-03",
  "status": "completed",
  "checked_at": "2026-12-09T07:00:00Z",
  "result_summary": {"total_orders": 10, "by_status": {"pagado_simulado": 9, "cancelado": 1}},
  "effect": "none"
}
```
- Errors: validator `422`; source API unavailable -> `error` (no data mutation).

## A-04 Abandoned Carts

- Trigger: daily
- Validator endpoint: `POST /api/v1/automation/validate/abandoned-carts`
- Read endpoint (to confirm): `GET {GATEWAY_BASE_URL}/api/v1/carts?inactive_days={inactive_days}&limit={limit}`
- Thresholds: `inactive_days >= 7` default for report, max by config; `limit <= 100`.
- Input (JSON):
```json
{
  "requested_by": "n8n-automation",
  "trace_id": "a04-2026-12-09",
  "inactive_days": 7,
  "limit": 100
}
```
- Output (report JSON):
```json
{
  "flow_id": "A-04",
  "status": "completed",
  "checked_at": "2026-12-09T09:00:00Z",
  "result_summary": {"inactive_days": 7, "inactive_carts_count": 4},
  "effect": "none"
}
```
- Errors: validator `422`; endpoint not available -> `error` (pending contract confirmation).

## A-05 Catalog Quality

- Trigger: weekly
- Validator endpoint: `POST /api/v1/automation/validate/catalog-quality`
- Read endpoint (to confirm): `GET {GATEWAY_BASE_URL}/api/v1/products?limit={limit}`
- Thresholds: at least one `include_missing_*` flag true; `limit <= 100`.
- Input (JSON):
```json
{
  "requested_by": "n8n-automation",
  "trace_id": "a05-2026-12-09",
  "include_missing_image": true,
  "include_missing_price": true,
  "include_missing_stock": true,
  "limit": 100
}
```
- Output (report JSON):
```json
{
  "flow_id": "A-05",
  "status": "completed",
  "checked_at": "2026-12-09T08:00:00Z",
  "result_summary": {"products_checked": 30, "products_with_issues": 3},
  "effect": "none"
}
```
- Errors: validator `422`; missing fields in source response -> `warning` with field names only.

## Validation mapping (current)

| Flow | Validator route | Schema limits |
|---|---|---|
| A-01 | `/api/v1/automation/validate/health-check` | targets in {gateway,catalog,orders,security} |
| A-02 | `/api/v1/automation/validate/low-stock` | `threshold 0..1000`, `limit <= MAX_PAGE_LIMIT` |
| A-03 | `/api/v1/automation/validate/orders-summary` | valid date range, `<= MAX_DATE_RANGE_DAYS` |
| A-04 | `/api/v1/automation/validate/abandoned-carts` | `inactive_days <= MAX_INACTIVE_DAYS`, `limit <= MAX_PAGE_LIMIT` |
| A-05 | `/api/v1/automation/validate/catalog-quality` | at least one flag true, `limit <= MAX_PAGE_LIMIT` |
