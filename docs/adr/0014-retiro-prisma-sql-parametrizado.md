# ADR-0014 — Retiro de Prisma y uso de SQL parametrizado

| Campo | Valor |
|---|---|
| Estado | Propuesto |
| Fecha | 2026-12-13 |
| Decisores | Equipo |
| Relacionados | [ADR-0004](0004-propiedad-datos.md), [ADR-0002](0002-fastify-workspaces.md), [`backend-tooling.md`](../backend-tooling.md), [`data-contracts.md`](../data-contracts.md) |

## Contexto

El backend tiene instalados `prisma`, `@prisma/client` y `@prisma/adapter-pg`, pero no existe un `schema.prisma`, no se genera cliente y ninguna parte del código importa Prisma. La persistencia real usa `pg` con consultas SQL parametrizadas y una capa de repositorios por servicio.

El [ADR-0004](0004-propiedad-datos.md) aceptó la Opción C: la persona responsable de la base de datos mantiene el esquema y las migraciones de `catalog_db` y `orders_db`; el backend solo consume ese contrato. Mantener Prisma instalado sin uso contradice esa decisión operativa, agrega dependencias y peso a la imagen, y confunde la documentación sobre qué tecnología se usa realmente.

## Decisión

Retirar Prisma del backend:

- eliminar `prisma` de `devDependencies`;
- eliminar `@prisma/client` y `@prisma/adapter-pg` de `dependencies`;
- conservar `pg` como único cliente de PostgreSQL;
- regenerar `package-lock.json` y verificar `npm ci`, `lint`, `typecheck`, `build` y `test`.

La decisión queda **propuesta** hasta la aprobación del equipo. No se modifica `package.json` mientras no se apruebe.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Veredicto |
|---|---|---|---|
| Retirar Prisma | Menos dependencias; coherencia con ADR-0004; imagen más liviana | Cambios en `package.json` y lockfile | **Recomendada** |
| Mantenerlo instalado sin uso | No requiere cambios inmediatos | Peso, confusión y deuda documental | Rechazada |
| Adoptar Prisma | Tipado y migraciones integradas | Choca con la propiedad de la BD (ADR-0004); exige un spike y un ADR nuevo | Rechazada para la beta |

## Consecuencias

- `package.json` y `package-lock.json` cambian; la instalación debe seguir siendo reproducible.
- La documentación que menciona Prisma como stack debe actualizarse para describirlo como dependencia retirada.
- Las pruebas y repositorios no cambian: ya usan `pg`.
- Si en el futuro se adopta Prisma, se hará con un ADR que reemplace a este y con coordinación explícita del dueño de la base de datos.

## Pendientes

- Aprobación del equipo.
- Ejecutar el retiro en la rama `chore/backend-remove-prisma` (fase F2).
- Verificar que no queden referencias a Prisma en código, lockfile ni documentación de stack.

## Referencias

- [ADR-0004 — Propiedad de datos y contrato backend–BD](0004-propiedad-datos.md)
- [`docs/backend-tooling.md`](../backend-tooling.md)
- [`docs/data-contracts.md`](../data-contracts.md)
- [`Backend/package.json`](../../Backend/package.json)
