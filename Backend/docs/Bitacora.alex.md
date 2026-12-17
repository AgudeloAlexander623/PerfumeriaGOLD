# Bitácora del backend

## 2026-12-02 — Catálogo y pedidos (P0, Opción C)

**Fecha:** 2026-12-02

## Resumen del día

Se implementó el P0 de catálogo y pedidos sobre la Opción C de ADR-0004: la base de datos conserva el esquema y el backend solo lo consume con SQL parametrizado. Se agregó el pool compartido `pg` con transacciones, traducción de errores de PostgreSQL y paginación de ADR-0006. `catalog-service` quedó con catálogo público, administración de productos, marcas, categorías, auditoría, consulta interna de presentaciones y reserva/liberación de stock. `order-service` quedó con carrito, fusión idempotente del carrito de invitado, direcciones, checkout con snapshot de precios, historial, detalle y administración de estados.

La seguridad se mantiene en el servicio: el gateway ya no es el único que valida el token. Las rutas de pedidos ejecutan `authenticate` y las administrativas añaden `requireRole('admin')`; el catálogo repite esa validación y protege las rutas internas con `x-internal-token` comparado en tiempo constante. El `user_id` sale siempre del claim `sub`.

Se documentó el contrato de datos en `docs/data-contracts.md` y los contratos OpenAPI de catálogo y pedidos. También se listaron los deltas que debe aplicar el dueño de la base de datos: `stock` en presentaciones, `slug`/`activa` en familias olfativas, `numero_pedido` y `cliente_email` en pedidos, historial de estados, idempotencia y auditoría. Mientras esos deltas no existan, las pruebas unitarias usan repositorios y clientes falsos; un checkout real contra PostgreSQL fallará en las columnas faltantes.

Se corrigieron errores de tipado del build (`exactOptionalPropertyTypes`), un bug de dos marcadores en la búsqueda `q`, el mapeo de `presentacion_id` en el carrito y la validación de parámetros con Zod. La suite quedó en 77 pruebas aprobadas en 7 archivos, y `npm run build` y `npm run typecheck` pasan. No se hizo commit.

## Archivos principales

- `packages/shared/src/db.ts` y `pagination.ts`.
- `services/catalog/src/{domain,repositories,routes,schemas.ts}`.
- `services/orders/src/{domain,clients,repositories,services,routes,schemas.ts}`.
- `docs/data-contracts.md`, `docs/api/catalog.openapi.yaml` y `docs/api/orders.openapi.yaml`.
- `services/orders/tests/orders.test.ts`, `services/orders/tests/orders-routes.test.ts` y `services/catalog/tests/catalog.test.ts`.

## Pendientes

- Aplicar los deltas SQL en `catalog_db` y `orders_db`.
- Habilitar `/api/v1/admin/audit` en el gateway cuando exista la consulta paralela de CU-23.
- Retirar las dependencias de Prisma cuando el equipo lo autorice.
- Hacer commit de esta entrega.

**Fecha:** 2026-11-20

## Resumen del día

Hoy construimos la base de la parte de seguridad de la aplicación. Preparamos un lugar propio y ordenado para guardar quiénes son los usuarios y cuándo comienza y termina cada visita. Antes esa idea vivía solo en los apuntes; ahora está instalada y funcionando.
¿Por qué lo hicimos? Porque para que una persona pueda registrarse y volver a entrar sin problemas, el sistema necesita recordarla y también cuidar ese recuerdo. Así evitamos que tenga que escribir su contraseña a cada momento y preparamos el terreno para que, más adelante, cerrar sesión signifique cerrarla de verdad. También pusimos al día los apuntes del equipo para que todos veamos el avance real y no una descripción antigua.
En el camino aparecieron tres detalles pequeños que corregimos con calma, y al final comprobamos que todo quedara bien: 24 revisiones salieron correctamente. Todavía falta crear los botones de registro e inicio de sesión, pero hoy dejamos unos cimientos claros, limpios y fáciles de seguir construyendo.

## cambios en el Rol de PO

**Fecha:** 2026-11-20
hicimos la primera daily para poder ver los avances dentro del proyecto, angel y daniel an habanzado en las tareas que ese les assignaron el dia lunes, a su ves se estan cumpliendo las metas del Sprint-GOAL para el dia Domingo realizaremos una vista previa para ver si realizamos parte del Sprint-backlog y ver que podemos mejorar para el dia lunes que es el dia de la sprint-planing de la segun semana

tambien hablamos con el scrum para poder ver si empezamos con la realizacion del Front para poder empezar con la creacion y coneccion de las API's que manejara el proyecto, ya que estas las tenemos que desarrollar desde cero para poder implementar el tema de los microservicios aparte de eso para poder conectarla como debe de ser con la aotomatizacion del proyecto
  

## 2026-11-13 — Capa JWT del backend

**Fecha:** 2026-11-13

## Resumen del día

Durante el día se completó la capa de autenticación JWT del backend. En Node.js se creó el módulo compartido de validación RS256 con claims (sub, iss, aud, exp, iat, jti y roles), guards de autenticación y rol, y configuración por entorno con fallo cerrado. El gateway quedó operativo con proxy /api/v1, CORS con orígenes explícitos y rechazo del comodín, rate limit global y estricto para auth, timeout, respuestas 503 con envelope, propagación de x-request-id y limpieza de cabeceras internas. Se añadieron 47 pruebas y la cobertura quedó en 73,09 %. En Python/FastAPI se construyó security-service: carga de clave RSA, firma RS256, JWKS, /health, envelope de errores, Dockerfile y servicio en Docker Compose. Se añadieron 20 pruebas. La integración extremo a extremo quedó verificada: el emisor generó un token, el gateway lo validó por JWKS y lo proxificó; sin token respondió 401. También se actualizó la bitácora y se realizaron cambios en el rol de PO (Product Owner) del proyecto.

## Cambios en el rol de PO

**Fecha:** 2026-11-13
Se realizaron cambios en el rol de PO (Product Owner) del proyecto.

