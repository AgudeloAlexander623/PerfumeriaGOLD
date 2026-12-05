# Utilidades y parches — C++

Ficha del componente de utilidades C++ de **Perfumes GOLD**. Su función es resolver parches puntuales o procesamiento de archivos **fuera de línea**, nunca dentro de la API, el gateway ni n8n.

> **Estado:** toolchain local disponible; sin utilidades creadas. Cualquier parche requiere autorización, revisión y evidencia.
>
> **Bitácora:** [`Bitacora.md`](Bitacora.md) es un espacio de notas rápidas de los programadores. **No se edita desde la documentación**; este README es la ficha estable del componente.

---

## 1. Propósito

Permitir parches y utilidades pequeñas cuando el volumen de datos o el tipo de cálculo justifique C++, sin agregar complejidad al runtime ni duplicar reglas de negocio.

## 2. Cuándo se justifica

| Se justifica | No se justifica |
|---|---|
| Procesar un archivo muy grande que Python/Node hacen lento. | Validar requests de la API. |
| Corregir datos con un parche revisable y reproducible. | Autenticar usuarios o emitir tokens. |
| Generar un reporte pesado a partir de un archivo. | Reemplazar el checkout o la lógica de stock. |
| Una demostración académica aprobada. | Duplicar una regla que ya vive en FastAPI/Fastify. |

Si no hay una medición que demuestre el beneficio, se usa Python.

## 3. Toolchain local

| Herramienta | Uso |
|---|---|
| `g++` 13.3 | Compilador C++23. |
| CMake 4.5 (`.venv`) | Configuración del proyecto. |
| Ninja 1.13 (`.venv`) | Build. |
| Conan 2.35 (`.venv`) | Dependencias, con caché local. |
| `gdb` | Depuración. |
| ASan/UBSan | Detección de memoria y comportamiento indefinido. |

La instalación es local al proyecto. No se instalan paquetes globales sin autorización.

## 4. Flujo de trabajo de un parche

1. **Propuesta:** describir el problema, la entrada, la salida y por qué C++.
2. **Datos de ejemplo:** preparar un archivo pequeño y reproducible.
3. **`--dry-run`:** mostrar qué cambiaría sin aplicar nada.
4. **Revisión:** otra persona revisa la salida y el alcance.
5. **Aplicación:** ejecutar sobre la copia autorizada y guardar el resumen.
6. **Evidencia:** dejar el comando, la entrada, la salida y el resultado.
7. **Limpieza:** archivar la utilidad si deja de usarse.

## 5. Reglas de seguridad

- No se conecta directamente a la base de datos de producción.
- Recibe archivos o datos por entrada estándar; no inventa rutas.
- Valida la entrada y falla con un mensaje claro.
- No imprime datos personales ni secretos.
- No se ejecuta dentro de n8n ni de la API.
- No reemplaza pruebas, contratos ni autorización.

Ver [ADR-0013](../../../docs/adr/0013-cpp-utilidades-aisladas.md) y [`docs/security.md`](../../../docs/security.md).

## 6. Compilación (cuando exista una utilidad)

```bash
source .venv/bin/activate
export CONAN_HOME="$PWD/.venv/conan2"

cmake -S microservices/patch -B microservices/patch/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build microservices/patch/build
```

La ruta exacta se ajusta a la utilidad aprobada. No se crea código hasta recibir autorización.

## 7. Referencias

- [`docs/automation.md`](../../../docs/automation.md)
- [ADR-0013](../../../docs/adr/0013-cpp-utilidades-aisladas.md)
- [ADR-0012](../../../docs/adr/0012-automatizacion-n8n.md)
- [`docs/security.md`](../../../docs/security.md)

---

**Última actualización:** 2026-12-05
**Estado:** toolchain disponible; sin utilidades implementadas.
