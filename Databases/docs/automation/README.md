# Notas de base de datos para automatización

El acceso de base de datos de solo lectura para automatización está definido en `Databases/migrations/automation/`.

## Restricciones de seguridad

- Rol: `automation_readonly` (sin privilegios de escritura/administración).
- Usuario: `automation_reader` (contraseña por entorno, no commiteada).
- Acceso: solo `SELECT` sobre vistas agregadas aprobadas.
- Sin acceso a `security_db`.
- Sin PII en reportes de automatización.

## Coordinación pendiente

- `catalog_db.presentaciones.stock` ya existe en el esquema canónico actual (`Databases/init/003_catalog_db.sql`); `v_automation_low_stock` lo expone. Falta definir umbral/regla de “bajo stock” en n8n (negocio).
- Los agregados de pedidos/carritos dependen del esquema actual en `Databases/init/004_orders_db.sql` (init canónico alineado al backend).
