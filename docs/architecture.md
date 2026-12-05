# Arquitectura del sistema

Documento de diseño de **Perfumes GOLD**. Explica cómo se compone el sistema, qué responsabilidad tiene cada servicio, quién es dueño de cada dato y cómo se comunican las piezas.

> **Alcance:** beta académica de 3 semanas y 4 personas. Ya existe código de aplicación en el backend y `security_db` tiene modelo y migración versionada; los endpoints de autenticación, catálogo, carrito y pedidos están implementados, mientras los contratos OpenAPI siguen en borrador. La **automatización está diseñada pero no implementada** ([`automation.md`](automation.md)). Este documento describe el diseño acordado y las decisiones aún abiertas; no reemplaza los [casos de uso](use-cases/README.md) ni los [contratos OpenAPI](api/README.md).

---

## 1. Principios

- **API-first:** toda la lógica se consume por API; la web y el futuro móvil usan los mismos contratos.
- **Microservicios:** cada servicio tiene una responsabilidad concreta y se despliega por separado.
- **Una base de datos por servicio:** no hay tablas ni joins compartidos.
- **Solo el gateway es público:** los servicios internos y PostgreSQL no se exponen a internet.
- **Contratos versionados:** las rutas usan el prefijo `/api/v1`.
- **Seguridad en el servidor:** el rol y el `user_id` salen del token, nunca del cuerpo ni de la URL.
- **Snapshots en pedidos:** el pedido conserva una copia inmutable de productos, precios y dirección.
- **Simplicidad:** sin Kafka, service mesh, event sourcing ni Kubernetes real en esta fase.
- **Docker desde el inicio:** cada servicio tendrá su propio Dockerfile.

---

## 2. Contexto del sistema

```mermaid
flowchart LR
    U[Visitante / Cliente / Administrador] --> W[Frontend web<br/>React + TypeScript]
    M[App móvil futura] -.-> G[Gateway<br/>Node.js + TypeScript]
    W -->|HTTPS /api/v1| G
    G --> S[security-service<br/>Python + FastAPI]
    G --> C[catalog-service<br/>Node.js + TypeScript]
    G --> O[order-service<br/>Node.js + TypeScript]
    S --> DB1[(security_db)]
    C --> DB2[(catalog_db)]
    O --> DB3[(orders_db)]
    O -->|HTTP interno| C
    A[n8n — automatización planeada<br/>solo lectura] -.->|consulta| G
    A -.->|avisos| T[Equipo]
```

**Diagrama:** [`diagrams/01-contexto-sistema.svg`](diagrams/diagramas-de-flujo/01-contexto-sistema.svg)

> n8n se muestra punteado porque es una fase posterior y no forma parte del camino crítico. Su diseño está en [`automation.md`](automation.md).

### Actores

| Actor | Descripción |
|---|---|
| **Visitante** | Persona sin sesión que explora el catálogo. |
| **Cliente** | Usuario registrado con rol `customer`. |
| **Administrador** | Usuario con rol `admin` que gestiona catálogo y pedidos. |
| **Sistema** | Servicios internos que validan, registran auditoría y ejecutan tareas automáticas. |

---

## 3. Contenedores

**Diagrama:** [`diagrams/02-arquitectura-contenedores.svg`](diagrams/diagramas-de-flujo/02-arquitectura-contenedores.svg)

| Contenedor | Tecnología | Responsabilidad | Expuesto |
|---|---|---|---|
| **Frontend web** | React + Vite + TypeScript + Tailwind CSS | Interfaz de la tienda, panel administrativo y consumo de la API | Público |
| **App móvil futura** | Por definir | Consumir la misma API en una fase posterior | Fuera de la beta |
| **Gateway** | Node.js 22 + Fastify 5 + TypeScript | Punto único de entrada, enrutamiento `/api/v1`, validación de JWT, CORS, rate limit y agregación de auditoría | Público |
| **security-service** | Python + FastAPI + Pydantic | Registro, login, refresh, logout, perfil, roles y emisión de tokens | Interno |
| **catalog-service** | Node.js 22 + Fastify 5 + TypeScript | Catálogo, marcas, categorías, presentaciones, precios, stock y auditoría de catálogo | Interno |
| **order-service** | Node.js 22 + Fastify 5 + TypeScript | Carrito, direcciones, checkout, pedidos, historial y auditoría de pedidos | Interno |
| **PostgreSQL** | PostgreSQL | Una base de datos por servicio | Interno |
| **Docker** | Docker + Docker Compose | Empaquetado y ejecución local | N/A |
| **n8n (planeado)** | n8n + validador FastAPI | Automatización de solo lectura, reportes y avisos al equipo | No |
| **Utilidades C++ (planeadas)** | g++ + CMake + Ninja + Conan | Parches y procesamiento fuera de línea | No |

### Responsabilidades detalladas

#### Gateway

- Recibir todo el tráfico público por HTTPS.
- Enrutar `/api/v1/*` al servicio correspondiente.
- Validar el access token JWT (RS256) y el rol cuando aplique.
- Aplicar CORS con lista de orígenes permitidos, Helmet y rate limit.
- Propagar un identificador de petición para trazabilidad.
- Agregar en paralelo los eventos de auditoría de `catalog` y `orders` (CU-23).
- No posee base de datos ni lógica de negocio propia.

#### security-service

- Registrar usuarios con rol `customer`.
- Autenticar y emitir access token + refresh token.
- Rotar el refresh token y revocar sesiones.
- Gestionar el perfil propio y el cambio de contraseña.
- Ser el único servicio que conoce las credenciales y los hashes.
- No gestiona catálogo, carrito, direcciones ni pedidos.

#### catalog-service

- Gestionar productos, presentaciones, marcas y categorías.
- Exponer catálogo público de solo lectura.
- Exponer administración de catálogo y stock.
- Revalidar precio y stock cuando `order-service` lo solicite.
- Descontar stock durante el checkout.
- Registrar auditoría de sus acciones administrativas.

#### order-service

- Gestionar el carrito autenticado.
- Gestionar direcciones de envío.
- Ejecutar el checkout simulado con idempotencia.
- Guardar pedidos con snapshots inmutables.
- Exponer historial y detalle de pedidos.
- Registrar auditoría de sus acciones administrativas.
- Consultar a `catalog-service` para precio y stock; nunca lee `catalog_db`.

#### Automatización (planeada)

- **n8n** programa y ejecuta flujos internos de solo lectura, y envía avisos al equipo.
- Un **validador FastAPI** normaliza las consultas antes de llamar a las APIs; no es dueño de datos.
- Los flujos consultan el gateway o las APIs y, si necesitan agregados, usan un rol de PostgreSQL de **solo lectura**.
- No crean pedidos, no modifican stock, no cambian roles y no atienden tráfico de usuarios.
- Si n8n falla, la tienda sigue funcionando: no es camino crítico.
- Las **utilidades C++** se ejecutan fuera de línea para parches o procesamiento de archivos; no están dentro de la API ni de n8n.

Detalle: [`automation.md`](automation.md), [ADR-0012](adr/0012-automatizacion-n8n.md) y [ADR-0013](adr/0013-cpp-utilidades-aisladas.md).

---

## 4. Propiedad de datos

| Base de datos | Dueño | Entidades principales | Regla |
|---|---|---|---|
| `security_db` | `security-service` | `users`, `sessions` | Solo `security-service` lee y escribe. |
| `catalog_db` | `catalog-service` | `products`, `product_variants`, `brands`, `categories`, `audit_events` | Solo `catalog-service` lee y escribe. |
| `orders_db` | `order-service` | `carts`, `cart_items`, `addresses`, `orders`, `order_items`, `order_addresses`, `order_status_history`, `audit_events` | Solo `order-service` lee y escribe. |

Reglas:

- **No hay tablas compartidas.** Cada servicio es dueño de su información.
- **No hay joins entre bases de datos.** Si un servicio necesita datos de otro, los pide por API.
- **Los pedidos guardan snapshots** de nombre, presentación, precio y dirección usados en la compra.
- **La auditoría es append-only** y cada servicio es dueño de la suya (CU-23).
- **La automatización no posee datos.** Consulta mediante APIs o un rol de solo lectura y no crea tablas ni escribe en las bases del proyecto.
- **La base de datos es responsabilidad de otra persona del equipo.** El backend no diseña los esquemas por su cuenta; el contrato se registra en [ADR-0004](adr/0004-propiedad-datos.md) y en [`data-contracts.md`](data-contracts.md) (aceptado con deltas pendientes).

---

## 5. Comunicación

| Origen | Destino | Protocolo | Autenticación | Notas |
|---|---|---|---|---|
| Frontend | Gateway | HTTPS | Bearer JWT / cookie de refresh | Único punto público. |
| Gateway | `security-service` | HTTP interno | Red privada | Proxy de `/api/v1/auth/*` y `/api/v1/users/*`. |
| Gateway | `catalog-service` | HTTP interno | Red privada | Proxy de catálogo y administración. |
| Gateway | `order-service` | HTTP interno | Red privada | Proxy de carrito, direcciones, pedidos y administración. |
| Gateway | `catalog` + `orders` | HTTP interno | Red privada | Consulta paralela de auditoría (CU-23). |
| `order-service` | `catalog-service` | HTTP interno | Por definir (ADR-0005) | Revalidar precio/stock y descontar stock. |
| Servicio | Su base de datos | TCP 5432 | Credenciales por servicio | Sin acceso cruzado. |
| n8n (planeado) | Validador FastAPI | HTTP interno | Red privada | Solo consultas de automatización. |
| n8n (planeado) | Gateway / APIs | HTTP interno | Token de servicio | Solo lectura. |
| n8n (planeado) | PostgreSQL | TCP 5432 | Rol de solo lectura | Reportes agregados; sin escrituras. |

### Reglas de comunicación

- El gateway **no** es un bus de negocio: solo enruta, valida y agrega cuando el caso lo exige.
- `order-service` **no** lee `catalog_db`; consulta a `catalog-service`.
- `catalog-service` **no** conoce carritos ni pedidos.
- `security-service` **no** conoce catálogo ni pedidos.
- Las llamadas internas deben tener **timeout**, **reintento controlado** y **manejo de error**; no se reintenta una operación no idempotente sin clave de idempotencia.
- La comunicación interna directa frente al paso por el gateway está pendiente en [ADR-0005](adr/0005-comunicacion-interna.md).

### Contratos

- La API pública usa REST/JSON y el prefijo `/api/v1`.
- Los contratos OpenAPI viven en [`api/`](api/README.md).
- Los errores, la paginación y la idempotencia se definen en [ADR-0006](adr/0006-errores-paginacion-idempotencia.md).
- El formato de error debe ser uniforme en todos los servicios.

### Automatización planeada

- n8n **no** reemplaza el gateway ni los servicios: solo consume información.
- Los flujos iniciales son de **solo lectura**; cualquier escritura requiere un ADR nuevo.
- El validador FastAPI aplica límites y formatos antes de consultar; no implementa reglas de negocio.
- Las utilidades C++ se ejecutan fuera de línea y no forman parte del runtime.
- Si n8n se detiene, la tienda no se degrada.
- Flujos, seguridad y criterios de aceptación: [`automation.md`](automation.md).

---

## 6. Autenticación y autorización

- `security-service` emite **JWT RS256** de 15 minutos y un refresh token opaco de 7 días por inactividad.
- El access token se envía como `Authorization: Bearer <token>`.
- El refresh token viaja en cookie `httpOnly`, `Secure` en producción y `SameSite=Lax`.
- El gateway valida la firma, la expiración y `typ: "access"`; cada servicio vuelve a validar el token y el rol (defensa en profundidad).
- El `user_id` y el rol salen del token; nunca del cuerpo ni de la URL.
- El rol `admin` se asigna por fuera de la aplicación y se valida en el servidor.
- La clave pública se entrega por JWKS en Docker/producción y por `JWT_PUBLIC_KEY` en local/pruebas, según [ADR-0003](adr/0003-jwt-rs256.md).
- El refresh token se rota en cada uso y se revoca al cerrar sesión; ver [ADR-0009](adr/0009-sesiones-refresh-cookies.md) y [ADR-0010](adr/0010-revocacion-access-tokens.md).

**Detalle completo:** [`security.md`](security.md).

---

## 7. Flujos principales

| Flujo | Casos de uso | Diagrama |
|---|---|---|
| Registro, login, refresh y logout | CU-01 a CU-04 | [`03-autenticacion.svg`](diagrams/diagramas-de-flujo/03-autenticacion.svg) |
| Catálogo, búsqueda y detalle | CU-07 a CU-10 | [`04-catalogo.svg`](diagrams/diagramas-de-flujo/04-catalogo.svg) |
| Carrito de invitado y autenticado | CU-11 a CU-15 | [`05-carrito-usuario.svg`](diagrams/diagramas-de-flujo/05-carrito-usuario.svg) |
| Direcciones y checkout | CU-16 y CU-17 | [`06-direcciones-checkout.svg`](diagrams/diagramas-de-flujo/06-direcciones-checkout.svg) |
| Historial y detalle de pedidos | CU-18 y CU-19 | [`07-historial-pedidos.svg`](diagrams/diagramas-de-flujo/07-historial-pedidos.svg) |
| Administración y auditoría | CU-20 a CU-25 | [`08-administracion.svg`](diagrams/diagramas-de-flujo/08-administracion.svg) |

---

## 8. Despliegue y entornos

| Entorno | Uso | Estado |
|---|---|---|
| Local | Docker Compose con frontend, gateway, servicios y PostgreSQL | Pendiente de implementación |
| Automatización | n8n en red interna; Docker para el entorno final | Planeado |
| Producción / demo | Proveedor por definir, HTTPS y variables de entorno | Pendiente |

Reglas:

- Cada servicio tiene su propio Dockerfile.
- `docker-compose` levanta el entorno local completo.
- PostgreSQL y los servicios internos no se publican a internet.
- Los secretos viven en variables de entorno o archivos montados; nunca en el repositorio.
- Solo se versiona `.env.example`.
- Cada servicio expone un healthcheck interno; el gateway expone `/health`.
- n8n, si se despliega, queda en la red interna, sin puerto público y con credenciales propias.
- Las utilidades C++ no se despliegan: se ejecutan a demanda y su salida se revisa.
- El despliegue y la integración continua se detallan en [`deployment.md`](deployment.md) y [`testing.md`](testing.md).

---

## 9. Requisitos no funcionales

| Categoría | Objetivo para la beta | Notas |
|---|---|---|
| **Alcance** | 25 a 30 productos simulados, 3 presentaciones por producto | Datos de demostración. |
| **Rendimiento** | Respuestas interactivas; paginación obligatoria en listados | Sin SLA formal por ser proyecto académico. |
| **Disponibilidad** | Mejor esfuerzo; `503` claro si falla una dependencia | No hay alta disponibilidad. |
| **Seguridad** | Controles de [`security.md`](security.md) aplicados | Pruebas de hacking ético del profesor. |
| **Escalabilidad** | Servicios sin estado; rate limit en memoria para una instancia | Almacén externo (Redis) solo si se escala. |
| **Mantenibilidad** | TypeScript estricto, Zod/Pydantic, pruebas y contratos | Una responsabilidad por servicio. |
| **Observabilidad** | Logs JSON con `requestId`, sin datos personales | Trazabilidad entre gateway y servicios. |
| **Automatización** | Flujos internos de solo lectura, con evidencia y sin datos personales | No bloquea la tienda ni reemplaza los servicios. |
| **Accesibilidad** | Interfaz responsive, HTML semántico, teclado y contraste | Responsabilidad del frontend. |
| **Portabilidad** | Docker y Docker Compose | Mismo entorno para todo el equipo. |
| **Datos** | UUID, ISO 8601 UTC, COP | Convenciones del README raíz. |

---

## 10. Riesgos y decisiones abiertas

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Deltas backend–BD sin aplicar | Catálogo y pedidos pueden fallar contra PostgreSQL real | [ADR-0004](adr/0004-propiedad-datos.md) aceptado y deltas en [`data-contracts.md`](data-contracts.md) §5. |
| Comunicación interna `orders` → `catalog` | Afecta latencia, red y seguridad | [ADR-0005](adr/0005-comunicacion-interna.md) sigue propuesto. |
| Autenticación sin contrato ni pruebas E2E | Retrasa la integración con frontend y demo | Endpoints implementados; falta `security.openapi.yaml` y suite E2E de [ADR-0009](adr/0009-sesiones-refresh-cookies.md). |
| Rotación de claves JWT | Puede invalidar sesiones activas | Ventana de solape de [ADR-0003](adr/0003-jwt-rs256.md). |
| Tiempo de la beta | Recorta alcance | Priorizar los 18 casos `Must`. |
| Automatización con permisos excesivos | Escritura accidental o fuga de datos | Rol de solo lectura, sin exposición y revisión de workflows ([ADR-0012](adr/0012-automatizacion-n8n.md)). |
| Dependencias de base de datos | Pueden quedar sin uso | Revisar los deltas antes de agregar nuevas dependencias. |

---

## 11. Referencias

- [README raíz](../README.md)
- [Casos de uso](use-cases/README.md)
- [Diagramas](diagrams/README.md)
- [Seguridad](security.md)
- [ADR](adr/README.md)
- [API](api/README.md)
- [Plan del backend](PLAN.md)

---

**Última actualización:** 2026-12-05
**Estado:** decisiones de autenticación cerradas; catálogo y pedidos siguen sujetos a ADR-0005 y a los deltas de `data-contracts.md`. Automatización documentada y no implementada.
