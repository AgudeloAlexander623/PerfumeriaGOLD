# Automation read-only database access

This folder contains SQL templates for the automation read-only role and aggregate views.

## Scope

- `catalog_db`: read-only aggregate views for A-02/A-05 support.
- `orders_db`: read-only aggregate views for A-03/A-04.
- `security_db`: no access (contains credentials/PII).

## Files

- `001_catalog_automation_readonly.sql`
- `002_orders_automation_readonly.sql`

## Rules

- Replace `CHANGE_ME_AUTOMATION_READER` before execution (or alter the role password after creation).
- Run only with DBA/authorized DB owner approval, after base schemas exist.
- Do not store real credentials in the repository. Use a separate user/password per environment.
- Grants are limited to approved aggregate views (`v_automation_*`). No access to `security_db` / no PII.

## Catalog note

`v_automation_low_stock` expone `presentaciones.stock` (esquema canónico actual). Ajustar umbrales/consultas de "bajo stock" en n8n según regla de negocio.
