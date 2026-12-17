# Contratos de API

Documento de convenciones y contratos de la API pública de **Perfumes GOLD**. El gateway es el único punto de entrada; los servicios internos implementan los contratos que aquí se describen.

> **Estado:** contratos alineados y aceptados para las rutas implementadas (2026-12-13). Las rutas que aún no existen se identifican como pendientes, no como parte de la API disponible. [ADR-0004](../adr/0004-propiedad-datos.md) está aceptado con la Opción C y [ADR-0005](../adr/0005-comunicacion-interna.md) con llamadas directas por la red privada.

---

## 1. Archivos

| Archivo | Servicio | Estado |
|---|---|---|
| [`gateway.openapi.yaml`](gateway.openapi.yaml) | Gateway | Aceptado |
| [`security.openapi.yaml`](security.openapi.yaml) | `security-service` | Aceptado |
| [`catalog.openapi.yaml`](catalog.openapi.yaml) | `catalog-service` | Aceptado |
| [`orders.openapi.yaml`](orders.openapi.yaml) | `order-service` | Aceptado |

La fuente de verdad de cada contrato es el archivo OpenAPI del servicio. El gateway solo documenta la superficie pública y el enrutamiento.

---

## 2. Convenciones generales

| Tema | Convención |
|---|---|
| Base path | `/api/v1` |
| Formato | JSON, UTF-8 |
| Fechas | ISO 8601 en UTC |
| Identificadores | UUID |
| Moneda | COP (peso colombiano) |
| Nombres de rutas | Sustantivos en plural y kebab-case |
| Nombres de campos | `camelCase` |
| Autenticación | `Authorization: Bearer <access token>` |
| Refresh token | Cookie `httpOnly` con token opaco; nunca en cuerpo ni URL |
| Access token | JWT RS256 de 15 minutos; `typ: "access"` |
| Refresh token | 7 días por inactividad; 30 días absolutos; rotación en cada uso |
| Versión | `/api/v1`; un cambio incompatible crea `/api/v2` |

---

## 3. Autenticación

- Los endpoints públicos no requieren token: catálogo, búsqueda, detalle y autenticación.
- Los endpoints protegidos requieren un access token JWT válido.
- El refresh token no se envía en el cuerpo ni en la URL; viaja en cookie `httpOnly`.
- El `user_id` y el rol salen del token; nunca del cuerpo ni de la URL.
- Las rutas de administración requieren rol `admin` validado en gateway y servicio.
- `POST /api/v1/auth/refresh` y `POST /api/v1/auth/logout` validan `Origin`/`Referer` cuando usan cookie.
- El contrato de autenticación y consulta del perfil se define en [`security.openapi.yaml`](security.openapi.yaml).

**Decisiones:** claves en [ADR-0003](../adr/0003-jwt-rs256.md), sesiones y cookies en [ADR-0009](../adr/0009-sesiones-refresh-cookies.md), revocación en [ADR-0010](../adr/0010-revocacion-access-tokens.md) y contraseñas en [ADR-0011](../adr/0011-politica-contrasenas.md).

---

## 4. Errores

Todas las respuestas de error usan el envelope de [ADR-0006](../adr/0006-errores-paginacion-idempotencia.md):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos enviados no son válidos.",
    "details": [
      {
        "field": "email",
        "code": "INVALID_FORMAT",
        "message": "El correo no tiene un formato válido."
      }
    ],
    "requestId": "6f1c2a9e-3b7d-4c1a-9e2f-8a4b5c6d7e8f"
  }
}
```

Códigos HTTP:

| Código | Uso |
|---|---|
| `400` | Petición mal formada o parámetros inválidos. |
| `401` | Token ausente, inválido o expirado. |
| `403` | Autenticado sin permiso. |
| `404` | Recurso inexistente o ajeno. |
| `409` | Conflicto de negocio o de idempotencia. |
| `422` | Regla de negocio incumplida. |
| `429` | Rate limit. |
| `500` | Error interno. |
| `503` | Dependencia no disponible. |

---

## 5. Paginación

Listados de catálogo, historial, administración y auditoría usan:

| Parámetro | Tipo | Por defecto | Máximo |
|---|---|---|---|
| `page` | entero ≥ 1 | `1` | — |
| `pageSize` | entero ≥ 1 | `20` | `100` |

Respuesta:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 57,
    "totalPages": 3
  }
}
```

---

## 6. Idempotencia

- Header `Idempotency-Key` obligatorio en `POST /api/v1/orders` y `POST /api/v1/cart/merge`.
- Valor UUID v4 generado por el frontend.
- Misma clave + mismo cuerpo devuelve la respuesta guardada.
- Misma clave + cuerpo distinto devuelve `409` con código `IDEMPOTENCY_CONFLICT`.
- Retención propuesta: 24 horas.

---

## 7. Mapa de rutas

| Prefijo | Servicio | Casos de uso | Autenticación |
|---|---|---|---|
| `/health` | Gateway | — | Pública |
| `/api/v1/auth/*` | `security-service` | CU-01 a CU-04 | Pública / cookie |
| `/api/v1/users/me` | `security-service` | CU-05 | Bearer |
| `/api/v1/products*` | `catalog-service` | CU-07 a CU-09 | Pública |
| `/api/v1/brands`, `/api/v1/categories` | `catalog-service` | CU-07, CU-08, CU-25 | Pública (lectura) |
| `/api/v1/cart*` | `order-service` | CU-11 a CU-15 | Bearer |
| `/api/v1/addresses*` | `order-service` | CU-16 | Bearer |
| `/api/v1/orders*` | `order-service` | CU-17 a CU-19 | Bearer |
| `/api/v1/admin/products*` | `catalog-service` | CU-20 | Bearer + `admin` |
| `/api/v1/admin/brands*`, `/api/v1/admin/categories*` | `catalog-service` | CU-25 | Bearer + `admin` |
| `/api/v1/admin/orders*` | `order-service` | CU-21, CU-22 | Bearer + `admin` |

> **CU-10** (página de mayoristas) es una página estática del frontend. No genera endpoints en la beta.
>
> **Pendientes fuera del contrato disponible:** edición del perfil (CU-06), cambio de contraseña (CU-24) y agregación de auditoría en el gateway (CU-23) no tienen handlers/ruta pública. `catalog-service` sí expone su auditoría en `/internal/v1/audit`, protegida por token interno **y** Bearer admin; no es una ruta del gateway.

---

## 8. Contratos por servicio

### `security-service`

- Registro, login, refresh y logout.
- Consulta del perfil propio; la edición no está implementada.
- Healthcheck y publicación del JWKS.
- Emisión y rotación de tokens.
- No gestiona catálogo, carrito, direcciones ni pedidos.

### `catalog-service`

- Catálogo público paginado y filtrable.
- Detalle de producto con presentaciones, precio y stock.
- Administración de productos, marcas, categorías y stock.
- Revalidación de precio y stock para `order-service`.
- Auditoría de acciones de catálogo.

### `order-service`

- Carrito autenticado y fusión del carrito de invitado.
- Direcciones de envío.
- Checkout idempotente y snapshots.
- Historial y detalle de pedidos.
- Administración de pedidos y auditoría.

### Gateway

- `/health`.
- Enrutamiento de `/api/v1/*`.
- Validación de JWT y rol.
- CORS, Helmet, rate limit y `requestId`.
- No agrega auditoría todavía; CU-23 queda pendiente.

---

## 9. Flujo de trabajo de un contrato

1. El caso de uso define el comportamiento y los criterios de aceptación.
2. El ADR correspondiente define las decisiones transversales.
3. Se escribe o actualiza el archivo OpenAPI del servicio.
4. Se revisa el contrato con frontend, backend y seguridad.
5. Se implementa el endpoint y se agregan pruebas de contrato.
6. El gateway se actualiza si cambia la superficie pública.
7. La documentación se actualiza en el mismo pull request.

Reglas:

- No se implementa un endpoint sin contrato.
- No se cambia un contrato sin actualizar el caso de uso y las pruebas.
- Los errores, la paginación y la idempotencia siguen [ADR-0006](../adr/0006-errores-paginacion-idempotencia.md).
- Los contratos se validan con una herramienta OpenAPI (Redocly CLI, Swagger Editor o similar) antes de integrarlos.

---

## 10. Validación

```bash
npx --yes @redocly/cli@2.91.0 lint docs/api/gateway.openapi.yaml docs/api/security.openapi.yaml docs/api/catalog.openapi.yaml docs/api/orders.openapi.yaml
```

La misma versión se ejecuta en el workflow de CI para validar los cuatro contratos en cada pull request y push a `main`.

---

## 11. Referencias

- [Arquitectura](../architecture.md)
- [Seguridad](../security.md)
- [ADR](../adr/README.md)
- [Casos de uso](../use-cases/README.md)
- [Diagramas](../diagrams/README.md)

---

**Última actualización:** 2026-12-13
**Estado:** los cuatro contratos describen rutas implementadas; el contrato de datos vive en [`data-contracts.md`](../data-contracts.md).
