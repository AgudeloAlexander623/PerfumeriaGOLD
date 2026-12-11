# Workflows n8n (automatización)

Workflows n8n de **solo lectura** para Perfumes GOLD (flujos A-01 a A-05). Existen como plantillas base (JSON) y deben mantenerse **inactivos** hasta validar credenciales/endpoints.

## Archivos

- `workflows/A-01_service_health_v1.json`
- `workflows/A-02_low_stock_v1.json`
- `workflows/A-03_orders_summary_v1.json`
- `workflows/A-04_abandoned_carts_v1.json`
- `workflows/A-05_catalog_quality_v1.json`
- `credentials/.env.example` (espejo de `infra/n8n/.env.example`; mantener sincronizado)

## Reglas de diseño

- Solo lectura: sin operaciones de creación/actualización/eliminación.
- Validar payloads con el validador de automatización antes de lecturas API.
- Sin PII, tokens ni secretos en reportes.
- Fuera del camino crítico (la tienda debe seguir funcionando si n8n falla).

## Importación

1. Abrir n8n.
2. Importar cada JSON desde `workflows/`.
3. Configurar variables de entorno desde `credentials/.env.example` (o `infra/n8n/.env.example`).
4. Mantener workflows inactivos hasta revisar endpoints/credenciales.

## Credenciales y DB (solo lectura)

- Usar `credentials/.env.example` como plantilla (sin secretos reales; una credencial por entorno).
- El acceso a DB debe usar `automation_reader` (rol `automation_readonly`, solo `SELECT` sobre vistas agregadas). Aplicar SQL en `Databases/migrations/automation/` antes de habilitar reportes por DB. Nunca dar acceso a `security_db`.
- n8n corre aislado (`infra/n8n`); conectar al stack de la app solo por la red opt-in documentada.

## Notas

- Los endpoints de lectura son placeholders alineados con `/api/v1` y pueden requerir ajuste cuando se cierren contratos.
- A-03/A-04/A-05 usan vistas agregadas de solo lectura (`v_automation_*`) cuando el rol read-only está provisionado.
