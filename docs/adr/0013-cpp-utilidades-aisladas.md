# ADR-0013 — C++ para parches y utilidades aisladas

| Campo | Valor |
|---|---|
| Estado | Aceptado — implementación pendiente de autorización |
| Fecha | 2026-12-05 |
| Decisores | Equipo, Product Owner |
| Relacionados | [ADR-0012](0012-automatizacion-n8n.md), [`automation.md`](../automation.md), [`microservices/patch/docs/README.md`](../../microservices/patch/docs/README.md) |

## Contexto

El proyecto es principalmente de entrada/salida: APIs, consultas a PostgreSQL, autenticación y notificaciones. Ese tipo de carga no se beneficia automáticamente de C++. Sin embargo, el equipo quiere poder compilar parches y utilidades pequeñas para corregir datos o procesar volúmenes grandes sin depender de un script improvisado.

El entorno local ya dispone de `g++ 13.3`, `make`, `gdb` y, dentro de `.venv`, `CMake`, `Ninja` y `Conan`. El riesgo no es compilar: es agregar complejidad, duplicar reglas de negocio o meter C++ en el camino crítico sin necesidad.

## Decisión

1. **C++ solo para herramientas aisladas.** Se usa en utilidades de línea de comandos y parches de datos que se ejecutan a demanda, nunca dentro de la API, el gateway, n8n o el checkout.
2. **Sin acceso directo a producción.** Una utilidad recibe un archivo, un CSV, un JSON o datos por entrada estándar; devuelve un resultado verificable. No se conecta a la base de datos de producción ni escribe tablas directamente.
3. **Sin duplicar lógica.** La validación de API, los contratos, la autenticación y las reglas de negocio siguen en FastAPI, Fastify y la base de datos. C++ no reimplementa esas reglas.
4. **Cada herramienta se justifica.** Solo se crea si el beneficio es medible: volumen que no conviene procesar en Python/Node, corrección puntual de datos o una demostración académica aprobada. Si no hay beneficio claro, se usa Python.
5. **Compilación reproducible y local.** CMake + Ninja + Conan, con el compilador del sistema y las dependencias dentro del proyecto. Nada se instala globalmente sin autorización.
6. **Seguridad y evidencia.** Toda utilidad debe tener modo de simulación (`--dry-run`), validación de entrada, salida clara, registro de lo que cambió y una prueba con datos de ejemplo. Los parches de datos se revisan antes de aplicarse.
7. **Ubicación.** El código y la documentación de estas herramientas viven en `microservices/patch/`. La bitácora de ese componente es de uso exclusivo de los programadores y no se edita desde la documentación.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Veredicto |
|---|---|---|---|
| Python | Rápido de escribir, mismas habilidades del equipo, suficiente para I/O | Menor rendimiento en cálculo intensivo | **Preferido por defecto** |
| Node.js / TypeScript | Mismo stack del backend | Menos adecuado para procesamiento numérico pesado | Válido para herramientas simples |
| C++ aislado | Rendimiento y control de memoria; valor académico | Más complejo de compilar, probar y mantener | **Aceptado solo para casos justificados** |
| Rust / Go | Seguridad y buen rendimiento | Curva de aprendizaje y toolchain nuevo | Rechazado para esta fase |
| C++ dentro de la API | Un solo lenguaje de alto rendimiento | Acopla el runtime, complica el despliegue y duplica validación | Rechazado |

## Consecuencias

- El proyecto suma un toolchain local de C++ que no afecta el despliegue de la beta.
- Cada utilidad necesita documentación, prueba y revisión antes de ejecutarse sobre datos reales.
- No hay dependencia de C++ en el runtime de la aplicación ni en n8n.
- Si una utilidad deja de usarse, se archiva con su documentación; no se mantiene código muerto.

## Pendientes

- Autorizar la primera utilidad o parche concreto y definir su entrada/salida.
- Medir si el caso realmente necesita C++ frente a Python.
- Definir el formato de evidencia y el procedimiento de revisión del parche.
- Evaluar si la utilidad se integra al CI solo como compilación de prueba.

## Referencias

- [`automation.md`](../automation.md)
- [ADR-0012 — Automatización operativa con n8n](0012-automatizacion-n8n.md)
- [`microservices/patch/docs/README.md`](../../microservices/patch/docs/README.md)
- [Repositorio de CMake](https://cmake.org/)
- [Conan 2](https://docs.conan.io/2/)
