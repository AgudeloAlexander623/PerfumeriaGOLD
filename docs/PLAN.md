# Backend — plan de planeación

> Documento de trabajo. No autoriza código de aplicación ni reemplaza los contratos OpenAPI.
> El alcance general está en el [README raíz](../README.md); el comportamiento funcional, en los [casos de uso](use-cases/README.md).

## 1. Objetivo

Decidir cómo se construirá el backend antes de escribir código: framework, contratos, esquemas, dependencias y orden de trabajo. La meta es que cada servicio tenga límites claros y que ninguna decisión se tome por accidente.

## 2. Restricciones

- Beta académica de 3 semanas y 4 personas.
- Microservicios obligatorios; una base de datos por servicio.
- Gateway como único servicio público; JWT RS256 emitido por `security-service`.
- PostgreSQL, Docker y TypeScript.
- Sin pagos reales, DIAN, Kafka, Kubernetes real ni app móvil en esta fase.
- No se escribe código de aplicación sin autorización explícita.

## 3. Lluvia de ideas: framework HTTP

`Vite` se incluyó en la comparación porque apareció como opción, pero **no es un framework de backend**: es una herramienta de build para el frontend. Por eso queda descartado para la API.

| Criterio | Fastify | NestJS | Vite |
|---|---|---|---|
| Rol | Framework HTTP para Node | Framework completo para Node | Build tool de frontend |
| Curva | Baja | Media/alta | No aplica al backend |
| Estructura | Libre y ligera | Módulos, DI y decoradores | No aplica |
| Rendimiento | Muy alto | Alto | No aplica |
| Validación | Zod o esquemas propios | DTOs y `class-validator` | No aplica |
| Pruebas | Vitest + inyección manual | Jest + `TestingModule` | No aplica |
| Instalación | `npm i fastify` + plugins | `nest new` + módulos | `npm create vite` |
| Documentación | Breve y orientada a plugins | Extensa y muy estructurada | Enfocada al frontend |
| Escalabilidad | Buena con servicios pequeños | Buena para equipos grandes | No aplica |
| Integración | Plugins oficiales | Ecosistema propio | React/Vue |
| Ideal para | Beta corta y microservicios | Equipos grandes con reglas | SPA React/Vue |
| Riesgo | Menos convenciones | Más peso y tiempo | No sirve como API |
| Veredicto | **Seleccionado** | Alternativa válida | **Descartado** |

**Decisión:** Fastify. Tres servicios pequeños, un equipo de 4 personas y 3 semanas favorecen una base ligera, rápida de arrancar y fácil de probar. NestJS queda descartado para esta beta y Vite no aplica al backend.

## 4. Ideas evaluadas

| Tema | Opciones | Idea inicial | Estado |
|---|---|---|---|
| Framework | Fastify / NestJS / Vite | Fastify | Confirmado |
| ORM | Prisma / Drizzle | Prisma | Confirmado |
| Dependencias | npm workspaces / package por servicio | npm workspaces | Confirmado |
| Validación | Zod / manual | Zod | Propuesto |
| Autenticación | JWT RS256 | Validar en gateway y servicios | Confirmado (ADR-0003, ADR-0010) |
| Sesiones | Refresh opaco + rotación | Cookie `httpOnly` y revocación | Confirmado (ADR-0009) |
| Contraseñas | Argon2id | Longitud mínima de 12 | Confirmado (ADR-0011) |
| API | REST/JSON `/api/v1` | OpenAPI por servicio | Contratos alineados con rutas implementadas (2026-12-13); CU-06, CU-24 y CU-23 siguen pendientes |
| Errores | Envelope JSON uniforme | Definir en ADR | Confirmado (ADR-0006) |
| Paginación | Offset / cursor | Offset para catálogo beta | Confirmado (ADR-0006) |
| Idempotencia | Header `Idempotency-Key` | Carrito y checkout | Definido en CU-15 y CU-17 |
| Logs | JSON estructurado | Sin datos personales | Pendiente |
| Bases de datos | Una por servicio | Sin joins entre bases | Confirmado |
| Mensajería | REST / broker | REST, sin Kafka | Definido por alcance |

## 5. Fases de trabajo

| Fase | Objetivo | Entregables | Depende de |
|---|---|---|---|
| F0 | Base documental y técnica | README, este plan, workspace, dependencias base | — |
| F1 | Decisiones y contratos | ADR de framework, API, auth y datos; OpenAPI de los `Must` | F0 |
| F2 | Esqueleto técnico | Dockerfiles, configuración, healthchecks, arnés de pruebas | F1 + autorización |
| F3 | Catálogo | Esquema Prisma de `catalog_db`, endpoints, seeds y pruebas | F2 |
| F4 | Pedidos | Esquema Prisma de `orders_db`, carrito, direcciones, checkout y pruebas | F3 |
| F5 | Integración de seguridad | Validación de JWT, roles y manejo uniforme de errores | F2 |
| F6 | Cierre | Endurecimiento, pruebas de flujo, documentación y demo | F3, F4 y F5 |

La autorización para código aplica desde F2. F0 y F1 son documentación y decisiones.

Estado actual: F0 y F2 están completas. En F1 están aceptados ADR-0003, ADR-0004, ADR-0005, ADR-0006, ADR-0008, ADR-0009, ADR-0010 y ADR-0011. Los cuatro contratos OpenAPI se alinearon con las rutas existentes; CU-06, CU-24 y la ruta pública de CU-23 quedan documentados como pendientes. Las migraciones de catálogo y pedidos están preparadas e integradas al arranque de bases nuevas; las bases existentes requieren aplicación explícita. F5 está avanzada: funcionan la validación JWT RS256, los guards de rol, el proxy del gateway con CORS y rate limit, y el emisor `security-service`. Siguen pendientes las pruebas E2E y la agregación pública de auditoría.

La secuencia detallada, el orden de dependencias y las puertas de salida de cada fase están en [`ROADMAP.md`](ROADMAP.md).

## 6. Dependencias

Criterio: instalar solo lo que se use y evitar paquetes que dupliquen funciones.

| Grupo | Paquetes | Estado | Destino |
|---|---|---|---|
| Base | `typescript`, `tsx`, `vitest`, `@vitest/coverage-v8`, `prisma` | Instalado | `Backend/package.json` |
| Tipos | `@types/node`, `@types/pg` | Instalado | `Backend/package.json` |
| Datos | `@prisma/client`, `@prisma/adapter-pg`, `pg` | Instalado | `Backend/package.json` |
| Validación | `zod` | Instalado; adopción por confirmar | `Backend/package.json` |
| JWT | `jose` | Instalado | `Backend/package.json` |
| Gateway | `fastify`, `@fastify/cors`, `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/http-proxy` | Instalado | Paquete del gateway |
| Catálogo y pedidos | `fastify`, `@fastify/helmet` | Instalado | Paquete de cada servicio |
| Pruebas de integración | `supertest` u equivalente | Pendiente | Paquete del servicio |
| Seguridad (Python) | `fastapi`, `pydantic-settings`, `PyJWT`, `SQLAlchemy[asyncio]`, `asyncpg`, `alembic` | Instalado | `security-service/pyproject.toml` |
| Frontend | React, Vite, Tailwind | Fuera de esta carpeta | `Frontend/` |

Cuando se elija el framework se instalarán sus plugins en cada servicio, no en la raíz, salvo que sean herramientas compartidas. `prisma` se queda en la raíz porque es una herramienta de desarrollo; los esquemas y clientes se generan por servicio.

## 7. Riesgos y preguntas abiertas

- **Fastify:** ya está elegido; falta validar la configuración de plugins y el proxy del gateway.
- **Rate limit:** el almacén en memoria sirve para una instancia; si se escala, hará falta Redis u otro almacén externo.
- **Prisma 7:** requiere `@prisma/adapter-pg` y `pg`; el cliente aún no está generado y hay que confirmar la configuración de conexión y la ruta de generación.
- **Workspaces:** npm puede hoistar dependencias y ocultar una que falte en un servicio. Verificar con `npm ls` al agregar paquetes.
- **Contratos:** el envelope, la paginación y la idempotencia están aceptados (ADR-0006); los cuatro OpenAPI quedaron alineados con las rutas implementadas el 2026-12-13.
- **JWT:** resuelto en ADR-0003: JWKS como mecanismo principal y PEM por entorno como respaldo. Falta implementar la rotación con múltiples claves.
- **Sesiones:** resuelto en ADR-0009 y ADR-0010: refresh opaco con rotación, cookie `httpOnly`, access token de 15 minutos y revocación diferida. `security_db` ya tiene migración y las rutas de sesión están documentadas; faltan pruebas E2E.
- **Contraseñas:** resuelto en ADR-0011: Argon2id, mínimo de 12 caracteres y bloqueo de contraseñas comunes. El hashing y el validador ya están implementados; falta cubrirlos con pruebas E2E.
- **Comunicación interna:** ADR-0005 acepta llamadas directas por la red privada, con secreto interno, timeout de 3000 ms y sin reintentos automáticos.
- **Auditoría e idempotencia:** falta definir retención, limpieza y responsables.
- **Entornos:** Docker y `.env.example` ya existen; falta CI.
- **Código:** el esqueleto fue autorizado; cada etapa de negocio requiere autorización explícita.

## 8. Próximos pasos

1. Ejecutar por fases el [plan de integración PostgreSQL, E2E y auditoría](testing.md). Los E2E de negocio dependen de completar primero los flujos frontend.
2. Autorizar e implementar CU-06, CU-24 y la agregación pública de auditoría CU-23 como tareas independientes si se requieren.
3. Continuar con el endurecimiento del gateway y CI.

## 9. Registro de decisiones

| Fecha | Decisión | Estado |
|---|---|---|
| 2026-11-10 | Usar Prisma con `@prisma/adapter-pg` y `pg` | Confirmado |
| 2026-11-10 | Organizar el backend con npm workspaces | Confirmado |
| 2026-11-10 | Instalar base TypeScript, Vitest, Zod, `jose` y Prisma | Hecho |
| 2026-11-10 | Usar Fastify 5 con plugins por servicio | Confirmado e instalado |
| 2026-11-10 | ADR-0008: ESM, project references y paquete `@perfumesgold/shared` | Aceptado |
| 2026-11-10 | Esqueleto del backend con `/health`, Docker y pruebas | Hecho |
| 2026-11-14 | ADR-0003: JWKS principal y PEM como respaldo | Aceptado |
| 2026-11-14 | ADR-0006: errores, paginación e idempotencia | Aceptado |
| 2026-11-14 | ADR-0009: sesiones, refresh opaco y cookies | Aceptado |
| 2026-11-14 | ADR-0010: access token de 15 minutos sin denylist en beta | Aceptado |
| 2026-11-14 | ADR-0011: Argon2id y política de contraseñas | Aceptado |
| 2026-11-14 | Contrato `security.openapi.yaml` | Pendiente en esa fecha; alineado y aceptado el 2026-12-13 |
| 2026-11-20 | `security_db`: modelo `users`/`sessions`, migración y PostgreSQL en Compose | Hecho |
| 2026-12-13 | ADR-0005: llamadas directas `orders` → `catalog` por red privada | Aceptado |
| 2026-12-13 | Cuatro contratos OpenAPI alineados con rutas implementadas | Hecho |

## 10. Plan ejecutado — cierre de contratos OpenAPI y ADR-0005

**Objetivo:** cerrar documentación y decisión arquitectónica sin presentar rutas inexistentes como funcionales ni añadir endpoints fuera del alcance.

1. **Inventariar la implementación:** comparar método, ruta, autenticación/rol, cabeceras, parámetros, cuerpos, respuestas y códigos HTTP de los cuatro OpenAPI con `security-service`, `catalog`, `orders` y `gateway`. Separar superficie pública, rutas técnicas y llamadas internas.
2. **Resolver brechas de alcance:** se retiraron de los contratos las operaciones sin handler (PATCH de perfil, cambio de contraseña y agregación pública de auditoría); se registraron como pendientes en `api/README.md`. También se corrigieron la seguridad AND de auditoría interna y los esquemas de listados y montos.
3. **Aprobar ADR-0005:** el responsable del proyecto aprobó la Opción A el 2026-12-13. El ADR registra red privada, secreto, timeout de 3000 ms y ausencia de reintentos automáticos.
4. **Sincronizar documentación:** ADR-0005, los cuatro contratos, `api/README.md`, arquitectura, despliegue, roadmap y README quedaron actualizados.
5. **Validar y revisar:** Redocly valida los cuatro documentos; la matriz de rutas coincide con handlers y configuración del gateway; pasaron 29 pruebas de rutas Node. Las pruebas Python de seguridad no se ejecutaron porque `pytest` no está instalado en este entorno.

**Criterios de cierre:** cuatro contratos válidos y sin operaciones descritas como disponibles si no existen; rutas, seguridad y respuestas coherentes con el código; ADR-0005 aprobado; documentación y pruebas verificadas. **Estado:** plan completado. Redocly no reporta errores; sus advertencias son por servidores locales, licencia no especificada y operaciones sin respuestas 4xx.
