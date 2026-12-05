# ADR-0012 — Automatización operativa con n8n

| Campo | Valor |
|---|---|
| Estado | Aceptado — implementación pendiente de autorización |
| Fecha | 2026-12-05 |
| Decisores | Equipo, Product Owner |
| Relacionados | [ADR-0013](0013-cpp-utilidades-aisladas.md), [`automation.md`](../automation.md), [ADR-0004](0004-propiedad-datos.md), [ADR-0006](0006-errores-paginacion-idempotencia.md), [`security.md`](../security.md) |

## Contexto

El proyecto necesita automatizar tareas operativas —revisar salud, stock, pedidos y calidad de datos— sin acoplar la beta a un motor nuevo ni duplicar la lógica de los servicios. n8n es un requisito académico y debe quedar accesible para el equipo, incluidas las personas que no programan.

Hoy `catalog-service`, `order-service` y `security-service` son dueños de sus datos y exponen (o expondrán) APIs. La automatización debe apoyarse en esas APIs y en el contrato de datos, no en accesos improvisados. Tampoco puede poner en riesgo la búsqueda, el checkout ni la autenticación.

Al momento de esta decisión **no existe ningún workflow implementado ni configurado**. Este ADR fija el diseño; la ejecución requiere autorización explícita.

## Decisión

1. **n8n orquesta, FastAPI valida.** n8n programa y conecta los pasos; un servicio FastAPI valida y normaliza las consultas antes de llamar a las APIs del proyecto. Los servicios del proyecto siguen siendo la fuente de verdad.
2. **Fase inicial de solo lectura.** Los primeros flujos solo consultan información (GET o vistas de lectura). No escriben en `catalog_db`, `orders_db` ni `security_db`, no crean pedidos, no modifican stock y no cambian roles.
3. **Fuera del camino crítico.** Un fallo, una pausa o una migración de n8n no debe afectar la búsqueda, el carrito, el checkout ni el inicio de sesión.
4. **n8n es interno.** No se publica a internet ni se expone como API pública. Las credenciales se guardan en el gestor de credenciales de n8n o en variables de entorno, nunca en el repositorio ni en los workflows versionados.
5. **Mínimo privilegio y datos mínimos.** La automatización usa un usuario de base de datos de solo lectura cuando necesite consultar directamente, y no exporta datos personales a herramientas externas. Los logs no incluyen correos completos, direcciones ni tokens.
6. **Flujos pequeños y verificables.** Cada flujo declara disparador, entradas, salidas, efectos, manejo de error y evidencia. Los primeros candidatos son: salud de servicios, reporte de stock bajo, resumen diario de pedidos y carritos abandonados. Ninguno modifica datos.
7. **Instalación local primero.** La evaluación se hace con una instalación local dentro de `infra/n8n`. Para el entorno final se prefiere Docker, pero el cambio se decide en un ADR o en la documentación de despliegue.
8. **C++ no orquesta.** Las utilidades C++ se rigen por [ADR-0013](0013-cpp-utilidades-aisladas.md) y quedan fuera de n8n y del runtime de la API.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Veredicto |
|---|---|---|---|
| n8n autoalojado | Interfaz visual, requisito académico, fácil de explicar al equipo, muchos conectores | Un componente más que operar y asegurar | **Aceptado** |
| GitHub Actions o `cron` + scripts | Ya existe Git y CI; sin servicio nuevo | Poca visibilidad para el equipo, credenciales dispersas, difícil de editar sin programar | Válido para CI, insuficiente para operación |
| Scripts Node.js o Python programados | Control total y mismas habilidades del equipo | Menos visibles, cada cambio requiere programar y desplegar | Válido para tareas puntuales, no para el objetivo académico |
| Zapier / Make | Rápido de montar | Servicio externo, costo y datos fuera del proyecto | Rechazado |
| Temporal / Airflow | Muy potente para flujos complejos | Sobredimensionado para una beta académica | Rechazado |

## Consecuencias

- Se documenta un componente nuevo (`microservices/automation/`) sin código ni workflows todavía.
- El equipo necesita aprender n8n y acordar una convención de nombres, credenciales y evidencia.
- Hacen falta un rol de base de datos de solo lectura, variables de entorno y un lugar local para los datos de n8n.
- Los contratos públicos y los esquemas de base de datos **no cambian** por esta decisión.
- La beta puede cerrarse sin automatización; la automatización no es un criterio de aceptación de la beta.

## Pendientes

- Autorizar la configuración y la primera ejecución de n8n.
- Definir el primer flujo y el destino de las notificaciones (correo, Slack, archivo o tablero).
- Crear el rol de solo lectura y documentar las variables de entorno.
- Decidir si el entorno final usa Docker o la instalación local.
- Escribir una prueba que demuestre que los flujos no escriben datos.

## Referencias

- [`automation.md`](../automation.md)
- [ADR-0013 — C++ para parches y utilidades aisladas](0013-cpp-utilidades-aisladas.md)
- [ADR-0004 — Propiedad de datos](0004-propiedad-datos.md)
- [ADR-0006 — Errores, paginación e idempotencia](0006-errores-paginacion-idempotencia.md)
- [`security.md`](../security.md)
- [Documentación de n8n](https://docs.n8n.io/)
