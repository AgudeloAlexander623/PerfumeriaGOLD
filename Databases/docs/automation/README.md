# Automation DB notes

Read-only database access for automation is defined by SQL templates in `Databases/migrations/automation/`.

## Security constraints

- Role: `automation_readonly` (no write/admin privileges).
- User: `automation_reader` (environment-specific password, not committed).
- Access: `SELECT` only on approved aggregate views.
- No access to `security_db`.
- No PII in automation reports.

## Pending coordination

- `catalog_db.presentaciones.stock` ya existe en el esquema canónico actual (`Databases/init/003_catalog_db.sql`); `v_automation_low_stock` lo expone. Definir umbral/regla de "bajo stock" en n8n (negocio).
- Orders/cart aggregates depend on current schema in `Databases/init/004_orders_db.sql` (init canónico ya alineado al backend).
