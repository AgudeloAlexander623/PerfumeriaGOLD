# Seeds (Databases/seeds)

Seeds de datos para entornos locales/dev. Ejecutar solo sobre el esquema **canónico** actual.

## Canónicos (compatibles con el backend actual)
- `001_roles.sql` — roles base (puede estar comentado/legacy según esquema de seguridad).
- `002_catalogo.sql` — catálogo base (marcas/productos/presentaciones con `stock` en `presentaciones`). **Compatible con el backend actual**.
- `003_permisos.sql` — permisos (puede estar comentado/legacy).

## Alternativos (NO aplicar con el backend actual)
- `004_inventario.sql` — **ALTERNATIVA**. Requiere `Databases/migrations/002_agregar_inventario.sql` (tabla `inventario`). Incompatible con el backend actual (usa `presentaciones.stock`).
- `005_calidades.sql` — **ALTERNATIVA**. Requiere `Databases/migrations/003_agregar_calidades.sql` (`calidades` + `productos.calidad_id`). Incompatible con el backend actual.

Los seeds 004/005 incluyen una guardia SQL que falla con mensaje explícito si se ejecutan sin su migración alternativa.

## Docker init
`infra/docker/initdb/00-init.sh` ejecuta solo init 001-004 + seeds 001-003 (si existen). **No** ejecuta 004/005.
