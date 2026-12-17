# Acceso de automatización a base de datos (solo lectura)

Plantillas SQL para el rol de automatización y las vistas agregadas de solo lectura.

## Alcance

- `catalog_db`: vistas agregadas para soporte de A-02/A-05.
- `orders_db`: vistas agregadas para A-03/A-04.
- `security_db`: **sin acceso** (contiene credenciales/PII).

## Archivos

- `001_catalog_automation_readonly.sql`
- `002_orders_automation_readonly.sql`

## Reglas

- Reemplazar `CHANGE_ME_AUTOMATION_READER` antes de ejecutar (o cambiar la contraseña del rol después de crearlo).
- Ejecutar solo con aprobación de DBA/propietario autorizado de la BD, cuando los esquemas base ya existan.
- No guardar credenciales reales en el repositorio. Usar usuario/contraseña distintos por entorno.
- Permisos limitados a vistas agregadas aprobadas (`v_automation_*`). Sin acceso a `security_db` y sin PII.

## Nota de catálogo

`v_automation_low_stock` expone `presentaciones.stock` (esquema canónico actual). Definir el umbral/regla de “bajo stock” en n8n según la regla de negocio.
