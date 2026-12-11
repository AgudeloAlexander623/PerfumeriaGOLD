# Automation DB notes

Read-only database access for automation is defined by SQL templates in `Databases/migrations/automation/`.

## Security constraints

- Role: `automation_readonly` (no write/admin privileges).
- User: `automation_reader` (environment-specific password, not committed).
- Access: `SELECT` only on approved aggregate views.
- No access to `security_db`.
- No PII in automation reports.

## Pending coordination

- `catalog_db.presentaciones` still lacks `stock` (see `docs/data-contracts.md` delta). The low-stock aggregate view must be updated when the delta is applied.
- Orders/cart aggregates depend on current schema in `Databases/init/004_orders_db.sql`.
