# Documentación del proyecto

Punto de entrada a la documentación global de **Perfumes GOLD**. El [README raíz](../README.md) explica el producto, el equipo, la estructura y el alcance; este índice organiza los documentos que desarrollan esos temas.

> **Estado del proyecto:** el backend ya tiene su esqueleto técnico y la validación JWT RS256 compartida (verificación de firma, claims y roles). `security-service` cuenta con emisor JWT/JWKS, modelo de `users`/`sessions`, migración versionada y endpoints de registro, login, refresh, logout y perfil; catálogo y pedidos tienen rutas implementadas. Los contratos OpenAPI siguen en borrador. La **automatización está documentada en [`automation.md`](automation.md), pero no implementada**. La documentación sigue siendo la fuente de verdad para el resto del desarrollo.

---

## 1. Mapa de documentos

| Documento | Qué responde | Estado | Última actualización |
|---|---|---|---|
| [`../README.md`](../README.md) | Qué es el proyecto, equipo, estructura, stack, flujos, reglas y cronograma | Redactado | 2026-12-05 |
| [`architecture.md`](architecture.md) | Cómo se compone el sistema, qué posee cada servicio y cómo se comunica | Redactado | 2026-12-05 |
| [`security.md`](security.md) | Qué amenazas existen, qué controles se aplican y cómo se prueba la seguridad | Redactado | 2026-12-05 |
| [`beta-criteria.md`](beta-criteria.md) | Cómo se demuestra que la beta está lista | Redactado | 2026-12-05 |
| [`PLAN.md`](PLAN.md) | Planeación del backend: fases, decisiones y pendientes | Redactado | 2026-12-05 |
| [`ROADMAP.md`](ROADMAP.md) | Ruta de desarrollo del backend por etapas y puertas de salida | Redactado | 2026-12-05 |
| [`automation.md`](automation.md) | Qué se automatiza, con qué tecnologías, límites y criterios de aceptación | Redactado | 2026-12-05 |
| [`scrum/scrum.md`](scrum/scrum.md) | Sprints, tablero, ceremonias, DoR/DoD y métricas | Redactado | 2026-11-11 |
| [`scrum/technical-stories.md`](scrum/technical-stories.md) | Historias técnicas (habilitadoras) que sostienen las funcionales | Redactado | 2026-12-05 |
| [`getting-started.md`](getting-started.md) | Cómo instalar, ejecutar y probar el proyecto en local | Redactado | 2026-12-05 |
| [`testing.md`](testing.md) | Estrategia, herramientas y cobertura de pruebas | Redactado | 2026-12-05 |
| [`backend-tooling.md`](backend-tooling.md) | Plan y seguimiento de Redis, Redocly, Testcontainers, Prisma y k6 | En progreso | 2026-12-13 |
| [`deployment.md`](deployment.md) | Docker, entornos, CI/CD, secretos y despliegue | Redactado | 2026-12-05 |
| [`data-contracts.md`](data-contracts.md) | Acuerdo de integración entre el backend y la base de datos | Aceptado con deltas | 2026-12-02 |
| [`use-cases/`](use-cases/README.md) | Qué debe hacer el sistema: 25 casos de uso y sus prioridades | Redactado | 2026-12-05 |
| [`scrum/user-stories.md`](scrum/user-stories.md) | Historias de usuario derivadas de los casos de uso, para el backlog | Redactado | 2026-11-11 |
| [`diagrams/`](diagrams/README.md) | Diagramas de contexto, contenedores y flujos | Redactado | 2026-12-05 |
| [`adr/`](adr/README.md) | Decisiones de arquitectura y su justificación | En progreso | 2026-12-05 |
| [`api/`](api/README.md) | Convenciones y contratos OpenAPI por servicio | En progreso | 2026-11-10 |

### Estados usados

| Estado | Significado |
|---|---|
| **Redactado** | El documento existe y cubre el alcance previsto; puede requerir revisión. |
| **En progreso** | Existe una parte, pero faltan secciones o contratos. |
| **Pendiente** | El documento está acordado en el índice, pero aún no se ha escrito. |
| **Bloqueado** | No se puede completar hasta que se apruebe una decisión (ver ADR). |

---

## 2. Cómo leer la documentación

### Si eres nuevo en el proyecto

1. [README raíz](../README.md): visión, alcance y estructura.
2. Este índice.
3. [`architecture.md`](architecture.md): cómo encajan las piezas.
4. [`use-cases/README.md`](use-cases/README.md): qué debe hacer el sistema.
5. [`diagrams/README.md`](diagrams/README.md): versión visual de los flujos.

### Si vas a programar el backend

1. [`architecture.md`](architecture.md): límites y propiedad de datos.
2. [`PLAN.md`](PLAN.md): fases, decisiones y pendientes.
3. [`ROADMAP.md`](ROADMAP.md): orden de trabajo y puertas de salida.
4. [`adr/README.md`](adr/README.md): decisiones tomadas y pendientes.
5. [`api/README.md`](api/README.md): convenciones y contratos.
6. [`security.md`](security.md): controles obligatorios.
7. [`use-cases/`](use-cases/README.md): comportamiento esperado y criterios de aceptación.
8. [Bitácora del backend](../Backend/docs/Bitacora.alex.md): cambios realizados, fechas y motivos.

### Si vas a programar el frontend

1. [`use-cases/`](use-cases/README.md): pantallas, flujos y validaciones.
2. [`api/README.md`](api/README.md): rutas, errores, paginación e idempotencia.
3. [`security.md`](security.md): manejo de sesión, tokens y datos personales.
4. [`diagrams/`](diagrams/README.md): flujos de autenticación, carrito y checkout.

### Si trabajas seguridad o base de datos

1. [`security.md`](security.md): amenazas, controles y pruebas.
2. [`architecture.md`](architecture.md): propiedad de datos y comunicación.
3. [`adr/`](adr/README.md): decisiones de autenticación y contrato de datos.
4. [`data-contracts.md`](data-contracts.md): acuerdo backend–BD y deltas pendientes.

### Si trabajas automatización

1. [`automation.md`](automation.md): alcance, flujos candidatos, límites y criterios de aceptación.
2. [ADR-0012](adr/0012-automatizacion-n8n.md): por qué n8n y qué no puede hacer.
3. [ADR-0013](adr/0013-cpp-utilidades-aisladas.md): cuándo se justifica C++.
4. [`security.md`](security.md): credenciales, permisos y datos mínimos.
5. [`microservices/automation/docs/README.md`](../microservices/automation/docs/README.md): ficha del componente.

### Si vas a evaluar o demostrar la beta

1. [`beta-criteria.md`](beta-criteria.md): criterios verificables y evidencia.
2. [`use-cases/`](use-cases/README.md): comportamiento esperado.
3. [`diagrams/`](diagrams/README.md): recorrido visual.
4. [`scrum/scrum.md`](scrum/scrum.md): plan de sprints y estado del tablero.

---

## 3. Convenciones de documentación

- La documentación se escribe en **español**; los identificadores técnicos, rutas, campos JSON y nombres de archivos de código quedan en **inglés**.
- Los archivos usan **kebab-case**: `beta-criteria.md`, `cu-17-checkout-simulado.md`.
- Las fechas usan **ISO 8601** y zona horaria **UTC**.
- Los identificadores son **UUID**; la moneda es **COP**.
- Cada documento declara su propósito y su alcance al inicio.
- Los enlaces son **relativos** y deben apuntar a archivos existentes.
- No se duplica contenido: si un tema pertenece a otro documento, se enlaza.
- Los estados se actualizan cuando cambia el documento, no solo cuando cambia el código.
- Los cambios de comportamiento actualizan el caso de uso y el contrato OpenAPI en el mismo pull request.
- Las decisiones importantes se registran como **ADR**; no se editan ADR aceptados, se crea uno nuevo que los reemplace.

---

## 4. Fuentes de verdad

| Tema | Fuente de verdad |
|---|---|
| Comportamiento funcional | [`use-cases/`](use-cases/README.md) |
| Historias de usuario (backlog) | [`scrum/user-stories.md`](scrum/user-stories.md) |
| Historias técnicas (habilitadoras) | [`scrum/technical-stories.md`](scrum/technical-stories.md) |
| Estructura y comunicación | [`architecture.md`](architecture.md) |
| Decisiones de arquitectura | [`adr/`](adr/README.md) |
| Contratos de API | [`api/`](api/README.md) |
| Automatización operativa | [`automation.md`](automation.md) |
| Controles de seguridad | [`security.md`](security.md) |
| Criterios de aceptación de la beta | [`beta-criteria.md`](beta-criteria.md) |
| Planificación y sprints | [`scrum/scrum.md`](scrum/scrum.md) |
| Stack y alcance general | [README raíz](../README.md) |

---

## 5. Decisiones

Estas decisiones están documentadas y afectan total o parcialmente otros documentos:

| ADR | Decisión | Estado | Impacto |
|---|---|---|---|
| [ADR-0003](adr/0003-jwt-rs256.md) | Entrega de la clave pública JWT | Aceptado | Autenticación, despliegue y `security.md` |
| [ADR-0004](adr/0004-propiedad-datos.md) | Contrato backend–base de datos y uso de Prisma | Aceptado (Opción C) | `data-contracts.md`, catálogo, pedidos y dependencias |
| [ADR-0005](adr/0005-comunicacion-interna.md) | Cómo se comunican `orders` y `catalog` | Propuesto | Arquitectura y contratos internos |
| [ADR-0006](adr/0006-errores-paginacion-idempotencia.md) | Formato de errores, paginación e idempotencia | Aceptado | Todos los contratos OpenAPI |
| [ADR-0009](adr/0009-sesiones-refresh-cookies.md) | Sesiones, refresh tokens y cookies | Aceptado | Autenticación y `security_db` |
| [ADR-0010](adr/0010-revocacion-access-tokens.md) | Revocación de access tokens | Aceptado | Autorización y vigencia de tokens |
| [ADR-0011](adr/0011-politica-contrasenas.md) | Hashing y política de contraseñas | Aceptado | Registro y cambio de contraseña |
| [ADR-0012](adr/0012-automatizacion-n8n.md) | Automatización operativa con n8n | Aceptado; implementación pendiente | `automation.md`, `security.md` y operación |
| [ADR-0013](adr/0013-cpp-utilidades-aisladas.md) | C++ para parches y utilidades aisladas | Aceptado; implementación pendiente | `microservices/patch/` y `automation.md` |

---

## 6. Documentos pendientes y prioridad

### Prioridad alta

- Contratos OpenAPI por servicio: `security.openapi.yaml`, `catalog.openapi.yaml` y `orders.openapi.yaml`.
- Enlace y README del tablero de GitHub Projects.
- `data-contracts.md`: no falta el documento (ya está aceptado); falta aplicar sus deltas en PostgreSQL.

### Prioridad media

- Mantener al día `getting-started.md`, `testing.md` y `deployment.md` cuando cambien comandos, puertos, variables o limitaciones de infraestructura.

### Prioridad baja

- `CONTRIBUTING.md`, plantillas de pull request e issues, guion de demo independiente y glosario extraído del README.

> La automatización **no** tiene documentos pendientes: su diseño está en [`automation.md`](automation.md). Los workflows de n8n son implementación y requieren autorización; no se consideran documentación pendiente.

---

## 7. Mantenimiento

- Cada cambio de comportamiento actualiza el caso de uso correspondiente.
- Cada cambio de API actualiza primero el contrato OpenAPI.
- Cada decisión nueva se registra como ADR antes de implementarse.
- Cada sprint actualiza `scrum.md` y los criterios de beta.
- La documentación se revisa en el mismo pull request que el cambio.

---

**Última actualización:** 2026-12-05
**Responsable:** equipo Perfumes GOLD
