# Plan de QA y pruebas — Perfumes GOLD

> **Propósito:** organizar el trabajo de QA desde cada cambio hasta la aceptación de la beta.
> **Alcance:** frontend, backend, servicio de seguridad, contratos y recorridos funcionales de la beta.
> **Fuente funcional:** [`use-cases/`](use-cases/README.md) y [`beta-criteria.md`](beta-criteria.md).
> **Regla de seguridad:** ejecutar pruebas destructivas o de seguridad únicamente en entornos locales o de staging autorizados, nunca contra producción sin autorización explícita.

## 1. Objetivo y prioridades

El trabajo de QA debe demostrar que los casos de uso funcionan, que los errores se manejan de forma segura y que otra persona puede repetir las pruebas. No se busca acumular casos ni perseguir un porcentaje de cobertura aislado.

Priorizar en este orden:

1. **Autenticación y autorización:** registro, sesión, roles, revocación y acceso a recursos ajenos.
2. **Compra:** carrito, fusión, stock, precio, idempotencia y creación del pedido.
3. **Datos y privacidad:** propiedad de pedidos/direcciones, exposición de información y secretos.
4. **Catálogo y administración:** consulta, filtros, disponibilidad y restricciones de rol.
5. **Experiencia transversal:** responsive, errores, carga y accesibilidad básica.

La aceptación de la beta se decide con los criterios de [`beta-criteria.md`](beta-criteria.md), no solo con el resultado de las pruebas automáticas.

## 2. Estado actual del proyecto

La CI existente está en [`.github/workflows/ci.yml`](../.github/workflows/ci.yml):

| Componente | Base disponible | Comandos locales |
|---|---|---|
| Backend | Vitest, pruebas en paquetes y servicios, Biome en CI | `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` desde `Backend/` |
| Frontend | Vitest y pruebas de componentes/páginas; lint, pruebas y build en CI | `npm run test`, `npm run lint`, `npm run build` desde `Frontend/` |
| Servicio de seguridad | pytest y Ruff en CI | `pytest -q`, `ruff check app tests` desde `microservices/security/security-service/` |
| Recorridos completos | Hay criterios de aceptación; Playwright no está configurado | Ejecución manual documentada hasta automatizar los flujos prioritarios |

La CI del backend actualmente ejecuta lint y pruebas, pero **no** ejecuta `npm run typecheck` ni `npm run build`. La CI del frontend sí ejecuta lint, pruebas y build. La ejecución real contra bases de datos depende de tener un entorno de prueba y de resolver los deltas documentados en [`data-contracts.md`](data-contracts.md).

## 3. Plan de trabajo

Realizar las fases en orden. Cada fase deja un resultado que permite empezar la siguiente y evita abrir trabajo de automatización antes de saber qué comportamiento se debe validar.

### Fase 1 — Preparar la matriz de pruebas

1. Tomar los 18 casos de uso **Must** como alcance mínimo y revisar los criterios B, S, Q e I de `beta-criteria.md`.
2. Dar a cada escenario un identificador estable (por ejemplo, `CU-17-PRE-PRICE-CHANGED`) y anotar:
   - precondiciones y datos necesarios;
   - pasos reproducibles y resultado esperado;
   - prioridad/riesgo;
   - nivel de prueba (unitaria, componente, integración, contrato o manual/E2E);
   - estado, evidencia y enlace a defecto si falla.
3. Cubrir primero los riesgos altos de autenticación, permisos, IDOR, stock, precio e idempotencia.

**Salida:** matriz trazable entre caso de uso, criterio de aceptación, prueba y evidencia. No duplicar reglas: enlazar al caso de uso que sea su fuente de verdad.

### Fase 2 — Preparar un entorno repetible y seguro

1. Seguir [`getting-started.md`](getting-started.md) para levantar el entorno local.
2. Usar cuentas y datos ficticios; no copiar datos personales ni secretos de producción.
3. Confirmar qué servicios, bases y migraciones están activos antes de planear pruebas de integración.
4. Registrar bloqueos del entorno (por ejemplo, deltas de esquema pendientes) como bloqueos, no como defectos del producto.
5. Definir cómo se crean y limpian datos de prueba sin borrar datos compartidos ni ejecutar operaciones sobre producción.

**Salida:** instrucciones verificadas para iniciar el entorno, usuarios de prueba y datos de prueba reiniciables.

### Fase 3 — Establecer una línea base automatizada

Ejecutar las suites existentes y guardar fecha, rama/commit, comandos y resultado:

```bash
(cd Backend && npm ci && npm run lint && npm run typecheck && npm test && npm run build)
(cd Frontend && npm ci && npm run lint && npm test && npm run build)
(
  cd microservices/security/security-service &&
    python -m pip install -e '.[dev]' &&
    ruff check app tests &&
    pytest -q
)
```

Los bloques pueden ejecutarse desde la raíz del repositorio. No instalar dependencias globalmente. Si algo falla, conservar el error completo y determinar si es fallo de código, configuración o entorno.

**Línea base del backend (2026-12-13):** ejecutada sobre `eb34e7c`; `npm ci`, `lint`, `typecheck`, `build` y `test` en verde, con 7 archivos y 77 pruebas. Docker local validado con `hello-world`. Evidencia, decisiones y seguimiento en [`backend-tooling.md`](backend-tooling.md).

**Salida:** reporte de línea base con fallos existentes y limitaciones conocidas. No marcar como regresión un fallo que ya estaba presente sin compararlo con la línea base.

### Fase 4 — Validar cambios por nivel

Para cada historia o pull request:

1. **Unitarias:** reglas de negocio, validaciones y casos límite del módulo modificado.
2. **Componentes UI:** estados visibles, interacciones, validación y errores; usar pruebas de frontend existentes.
3. **Integración:** interacción entre rutas, servicios, repositorios y base de datos en un entorno de prueba.
4. **Contrato:** validar estructuras, códigos de error y compatibilidad entre consumidores y servicios; actualizar OpenAPI y las pruebas relacionadas cuando cambie una API.
5. **Manual/E2E:** recorrer el flujo completo desde la interfaz para cambios que afecten un caso de uso crítico.

No sustituir pruebas de integración con mocks cuando el riesgo dependa de transacciones, restricciones de base de datos o concurrencia. Si aún no hay entorno real disponible, documentar explícitamente esa limitación.

**Salida:** pruebas asociadas al cambio y evidencia de los niveles que sí se pudieron ejecutar.

### Fase 5 — Ejecutar regresión funcional y exploratoria

Recorrer los casos Must con datos limpios, siguiendo la matriz. En cada flujo, incluir según corresponda:

- entrada válida, inválida, vacía y en límites;
- usuario visitante, cliente autenticado y administrador;
- carga, respuesta vacía, error de servicio y reintento;
- doble envío, cambio de precio/stock y acceso a un recurso ajeno;
- vista móvil y escritorio para los flujos visibles en frontend.

Usar [`beta-criteria.md`](beta-criteria.md) como lista de aceptación y registrar resultados criterio por criterio. Las pruebas de seguridad activas y el escaneo de despliegue deben hacerse solo en un entorno autorizado.

**Salida:** criterios aprobados/reprobados/bloqueados y evidencia reproducible para los fallos.

### Fase 6 — Reportar, corregir y verificar defectos

Para cada defecto, registrar:

- título claro, ambiente, versión/commit y precondiciones;
- pasos mínimos para reproducir;
- resultado esperado y resultado observado;
- severidad, prioridad y criterio/caso de uso afectado;
- evidencia sanitizada (captura, respuesta o log sin tokens, contraseñas ni datos personales).

Después de corregir: repetir el caso que falló, ejecutar regresión cercana y comprobar que la prueba automatizada correspondiente evita que reaparezca. Un caso no ejecutable por dependencia externa queda **bloqueado**, no aprobado.

**Salida:** defectos reproducibles y estado actualizado de su verificación.

### Fase 7 — Decidir la salida de beta

Dar **GO** solo si se cumplen los criterios de [`beta-criteria.md`](beta-criteria.md): los Must pasan, no quedan hallazgos críticos/altos abiertos, el despliegue y el entorno requerido funcionan, y el recorrido de demo se completa. Para cada resultado, guardar:

- identificador del criterio y estado;
- fecha, commit y ambiente;
- comando o pasos ejecutados;
- resultado y evidencia;
- limitaciones o defectos aceptados, con responsable.

**Salida:** reporte de aceptación y decisión GO/NO-GO. Cualquier excepción debe quedar aprobada y documentada; no cambiar el estado a aprobado por falta de tiempo.

## 4. Rutina recomendada

| Momento | Trabajo de QA | Criterio de salida |
|---|---|---|
| Al iniciar una historia | Revisar caso de uso, criterios, riesgos y datos necesarios | Escenarios claros y comprobables |
| Durante el desarrollo | Acordar ejemplos y casos límite con desarrollo; reportar bloqueos temprano | Comportamiento esperado sin ambigüedad |
| En cada pull request | Revisar pruebas del cambio y estado de CI; probar manualmente si afecta un flujo crítico | CI verde y sin regresiones conocidas |
| Al cerrar un sprint | Regresión de Must modificados y revisión de defectos abiertos | Evidencia actualizada en la matriz |
| Antes de demo/release | Regresión de aceptación en staging y revisión de seguridad autorizada | Decisión GO/NO-GO documentada |

## 5. Mejoras propuestas al proceso automatizado

Estas son tareas planificadas, no capacidades que se deban dar por terminadas:

1. Añadir `npm run typecheck` y `npm run build` al job de backend en CI.
2. Confirmar que todas las suites de CI ejecutan al abrir pull requests hacia las ramas de integración relevantes, no únicamente `main`.
3. Preparar una base de datos aislada y datos de prueba para validar integración, transacciones, migraciones y restricciones.
4. Elegir y configurar Playwright cuando los recorridos críticos de frontend estén estables; empezar por registro/login, catálogo, carrito y checkout simulado.
5. Publicar cobertura como información para encontrar áreas sin pruebas; acordar umbrales después de medir una línea base y priorizar riesgos, no antes.

## 6. Registro mínimo de resultados

Mantener la matriz en el tablero o herramienta de QA del equipo; no crear una copia divergente de los casos de uso. Usar como mínimo estas columnas:

| ID | Caso/criterio | Prioridad | Tipo | Resultado | Commit/ambiente | Evidencia/defecto |
|---|---|---|---|---|---|---|
| `CU-xx-...` | Enlace a caso y criterio | Alta/Media/Baja | Unit/Componente/Integración/Contrato/Manual | Pendiente/Pasa/Falla/Bloqueado | SHA + ambiente | Enlace |

La evidencia debe poder compartirse sin revelar secretos. Nunca guardar tokens, contraseñas, llaves privadas ni datos personales en capturas, fixtures, logs o reportes.

---

**Última actualización:** 2026-12-11
