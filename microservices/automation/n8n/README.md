# n8n Workflows (Automation)

Read-only n8n workflows for Perfumes GOLD automation flows A-01 to A-05.

## Files

- `workflows/A-01_service_health_v1.json`
- `workflows/A-02_low_stock_v1.json`
- `workflows/A-03_orders_summary_v1.json`
- `workflows/A-04_abandoned_carts_v1.json`
- `workflows/A-05_catalog_quality_v1.json`
- `credentials/.env.example`

## Design rules

- Read-only only: no create/update/delete operations.
- Validate payloads with the automation validator before API reads.
- No PII, tokens, or secrets in reports.
- Keep workflows out of the critical path (store must keep working if n8n fails).

## Import

1. Open n8n.
2. Import each JSON from `workflows/`.
3. Configure environment variables from `credentials/.env.example`.
4. Keep workflows inactive until endpoints/credentials are reviewed.

## Credentials & DB (read-only)

- Use `credentials/.env.example` as template (no real secrets; one credential per environment).
- DB access must use `automation_reader` (role `automation_readonly`, SELECT-only on aggregate views). Apply SQL in `Databases/migrations/automation/` before enabling DB-based reports. Never grant access to `security_db`.
- n8n runs isolated (`infra/n8n`); connect to the app stack only via the documented opt-in network.

## Notes

- Endpoints used by read nodes are placeholders aligned with `/api/v1` and may require adjustment when contracts are finalized.
- A-03/A-04/A-05 use read-only aggregate views (`v_automation_*`) when the read-only role is provisioned.
