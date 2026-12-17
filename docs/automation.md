# Automatización operativa — Perfumes GOLD

Documento de diseño de la automatización del proyecto. Explica **qué** se quiere automatizar, **con qué tecnologías**, **qué límites** tiene y **cómo** se verificará. No reemplaza los casos de uso ni los contratos OpenAPI.

> **Estado:** documentado/base. Existen plantillas de infraestructura y workflows A-01..A-05 (JSON, inactivos) y SQL read-only; falta validación, credenciales reales y operación E2E. La configuración/ejecución requiere autorización explícita del Product Owner.
>
> **Alcance:** automatización **de solo lectura** y **fuera del camino crítico**. No crea pedidos, no modifica stock, no cambia roles y no interviene en la búsqueda, el carrito ni el checkout.
>
> **Decisiones:** [ADR-0012](adr/0012-automatizacion-n8n.md) (n8n) y [ADR-0013](adr/0013-cpp-utilidades-aisladas.md) (C++ aislado).

---

## 1. Propósito

Automatizar tareas repetitivas de operación y observabilidad para que el equipo dedique tiempo al producto, sin poner en riesgo la beta ni duplicar la lógica de los servicios. La automatización debe ser fácil de entender para todo el equipo, incluida la persona que no programa.

Objetivos concretos:

1. Detectar servicios caídos o degradados antes que el usuario.
2. Avisar sobre stock bajo o datos incompletos del catálogo.
3. Producir resúmenes operativos de pedidos sin exponer datos personales.
4. Dejar un camino claro para incorporar más flujos sin tocar el núcleo.
5. Servir como evidencia académica de automatización y trabajo con n8n.

---

## 2. Principios

| Principio | Regla |
|---|---|
| **Fuente de verdad** | `catalog-service`, `order-service` y `security-service` siguen siendo dueños de sus datos. La automatización no crea tablas paralelas. |
| **Solo lectura primero** | Los flujos iniciales consultan; no escriben en las bases ni en las APIs. |
| **Fuera del camino crítico** | Si n8n falla, la tienda sigue funcionando. Ningún flujo es requisito para buscar, comprar o iniciar sesión. |
| **Mínimo privilegio** | Credenciales propias, rol de base de datos de solo lectura y permisos limitados a lo que el flujo necesita. |
| **Datos mínimos** | No se exportan correos completos, direcciones, tokens ni contraseñas. Los reportes agregan o enmascaran. |
| **Idempotencia** | Repetir un flujo no debe duplicar notificaciones ni reportes. |
| **Observabilidad** | Cada ejecución deja estado, duración, resultado y error consultable. |
| **Documentación primero** | Un flujo se implementa solo cuando su objetivo, entradas, salidas y evidencia están escritos. |

---

## 3. Arquitectura

```mermaid
flowchart LR
    N[n8n<br/>orquestador] --> V[Validador FastAPI<br/>normaliza consultas]
    V --> G[Gateway / APIs<br/>solo lectura]
    G --> C[catalog-service]
    G --> O[order-service]
    G --> S[security-service]
    N --> R[(Vista o rol<br/>de solo lectura)]
    N --> A[Avisos al equipo<br/>correo / chat / archivo]
    P[Utilidades C++<br/>fuera de línea] -.->|archivos o reportes| N
```

### Responsabilidades

| Componente | Responsabilidad | No hace |
|---|---|---|
| **n8n** | Programar, ejecutar y registrar los flujos; conectar avisos. | No implementa reglas de negocio ni escribe datos. |
| **Validador FastAPI** | Validar y normalizar parámetros antes de consultar. | No es dueño de datos ni reemplaza a los servicios. |
| **Gateway / APIs** | Entregar la información oficial. | No conoce workflows. |
| **Base de datos (opcional)** | Permitir consultas agregadas mediante un rol de solo lectura. | No se usa para escrituras de automatización. |
| **Utilidades C++** | Procesar archivos o parches puntuales fuera de línea. | No se ejecutan dentro de n8n ni de la API. |

> El validador FastAPI es un servicio nuevo y pequeño; no debe confundirse con `security-service`, que ya usa FastAPI.

---

## 4. Tecnologías

| Tecnología | Uso previsto | Estado |
|---|---|---|
| **n8n** | Orquestación visual de flujos, credenciales y ejecuciones. | Instalación local aislada en `infra/n8n/`; plantillas/workflows A-01..A-05 (inactivos), sin datos de producción. |
| **FastAPI + Pydantic** | Validar y normalizar consultas delgadas. | Planeado/base documental; pendiente implementación. |
| **PostgreSQL** | Consultas agregadas con un rol de solo lectura. | Planeado; el rol no existe. |
| **C++ (g++, CMake, Ninja, Conan)** | Parches y utilidades aisladas. | Toolchain local disponible; sin utilidades creadas. |
| **Docker** | Empaquetar n8n para el entorno final. | Plantilla local en `infra/n8n/`; despliegue final pendiente. |

### Por qué n8n

- Es un requisito académico y permite mostrar el flujo sin programar cada paso.
- El equipo puede revisar y ajustar los flujos desde una interfaz.
- Se autoaloja y no obliga a enviar datos a un servicio externo.

### Por qué un validador FastAPI

- Evita que n8n arme consultas arbitrarias.
- Centraliza reglas de validación, límites y formatos.
- Mantiene la automatización lejos de la lógica de negocio.

### Por qué C++ solo fuera de línea

C++ no mejora una API dominada por entrada/salida. Se reserva para procesar archivos grandes o corregir datos puntuales, con revisión y evidencia. Ver [ADR-0013](adr/0013-cpp-utilidades-aisladas.md).

---

## 5. Flujos candidatos

Ninguno está implementado. El orden indica prioridad, no compromiso de fecha.

| ID | Flujo | Disparador | Entrada | Salida | Efecto |
|---|---|---|---|---|---|
| **A-01** | Salud de servicios | Cada 15 minutos | `GET /health` del gateway y servicios | Aviso si algo falla | Solo lectura |
| **A-02** | Stock bajo | Diario | Presentaciones con `stock <= umbral` | Reporte para el equipo | Solo lectura |
| **A-03** | Resumen de pedidos | Diario | Conteo y total agregado por estado | Resumen sin datos personales | Solo lectura |
| **A-04** | Carritos abandonados | Diario | Carritos sin actividad en N días | Conteo agregado | Solo lectura |
| **A-05** | Calidad del catálogo | Semanal | Productos sin precio, stock, slug o imagen | Lista de pendientes | Solo lectura |

### Criterios por flujo

Cada flujo debe declarar:

1. **Objetivo:** qué decisión permite tomar.
2. **Disparador:** horario, manual o evento.
3. **Entradas:** rutas, parámetros y límites.
4. **Salidas:** reporte o aviso, con formato.
5. **Efectos:** debe decir “ninguno” mientras sea de solo lectura.
6. **Errores:** qué pasa si la API no responde o devuelve datos incompletos.
7. **Evidencia:** captura, archivo o historial de ejecución.

---

## 6. Fuera de alcance

- Crear, cancelar o modificar pedidos.
- Reservar, descontar o reponer stock.
- Enviar correos o mensajes a clientes.
- Exportar datos personales a herramientas externas.
- Reemplazar el gateway, los servicios o los contratos OpenAPI.
- Tomar decisiones de negocio (precios, descuentos, reembolsos).
- Ejecutar C++ dentro de n8n o de la API.

Cualquier flujo que necesite escribir datos requiere un ADR nuevo y autorización explícita.

---

## 7. Seguridad

| Control | Implementación esperada |
|---|---|
| Exposición | n8n solo en red interna o local; nunca público. |
| Autenticación | Usuario propio de n8n; sin credenciales compartidas. |
| Credenciales | Gestor de n8n o variables de entorno; nunca en el repositorio. |
| Base de datos | Rol de solo lectura, limitado a las vistas o tablas necesarias. |
| APIs | Token de servicio con permisos mínimos; sin rol `admin` si no se necesita. |
| Datos personales | Reportes agregados o enmascarados; sin correos, direcciones ni tokens. |
| Logs | Sin secretos ni cuerpos completos; retención acordada. |
| Workflows | Revisados antes de activarse; cambios versionados como JSON. |
| Fallo | Si un flujo falla, se registra y se avisa; no bloquea la tienda. |

El detalle de amenazas y controles está en [`security.md`](security.md).

---

## 8. Operación local

La instalación de evaluación vive en `infra/n8n/`. Los datos, workflows exportados y credenciales **no se versionan**.

Variables de entorno previstas (solo nombres):

| Variable | Para qué |
|---|---|
| `N8N_HOST` | Interfaz local. |
| `N8N_PORT` | Puerto de la interfaz. |
| `N8N_ENCRYPTION_KEY` | Cifrado de credenciales. |
| `N8N_DATA_DIR` | Datos locales de n8n. |
| `AUTOMATION_API_BASE_URL` | URL interna del gateway o validador. |
| `AUTOMATION_READONLY_DB_URL` | Conexión de solo lectura, si se usa. |
| `AUTOMATION_ALERT_WEBHOOK` | Destino de avisos. |

Reglas:

- No ejecutar n8n como `root`.
- No abrir el puerto a internet.
- Exportar los workflows a JSON y revisarlos en un pull request.
- Documentar cada ejecución de prueba y su resultado.
- Para el entorno final, evaluar Docker antes de desplegar.

---

## 9. Criterios de aceptación

Un flujo se considera listo cuando:

- [ ] Su documentación existe y está enlazada desde este archivo.
- [ ] Se ejecutó en seco con datos de ejemplo.
- [ ] Se demostró que **no escribe** en las bases ni en las APIs.
- [ ] Un fallo del flujo no afecta la tienda.
- [ ] No expone datos personales ni secretos en logs o reportes.
- [ ] Repetir la ejecución no duplica avisos ni reportes.
- [ ] La evidencia quedó registrada.
- [ ] Otra persona del equipo pudo reproducirlo.

---

## 10. Fases

| Fase | Objetivo | Entregable | Estado |
|---|---|---|---|
| D0 | Decisiones y alcance | ADR-0012, ADR-0013 y este documento | Hecho |
| D1 | Base local | n8n aislado, datos fuera de Git y variables definidas | Pendiente de autorización |
| D2 | Validador | Servicio FastAPI mínimo con pruebas | Pendiente |
| D3 | Primer flujo | A-01 o A-02 en solo lectura, con evidencia | Pendiente |
| D4 | Flujos operativos | A-03, A-04 y A-05 según prioridad | Pendiente |
| D5 | Endurecimiento | Credenciales, rol de lectura, backups y revisión | Pendiente |

La beta **no depende** de estas fases. Se ejecutan después de cerrar los Must o en paralelo si el equipo tiene capacidad.

---

## 11. Referencias

- [ADR-0012 — Automatización operativa con n8n](adr/0012-automatizacion-n8n.md)
- [ADR-0013 — C++ para parches y utilidades aisladas](adr/0013-cpp-utilidades-aisladas.md)
- [`architecture.md`](architecture.md)
- [`security.md`](security.md)
- [`data-contracts.md`](data-contracts.md)
- [`api/README.md`](api/README.md)
- [`microservices/automation/docs/README.md`](../microservices/automation/docs/README.md)
- [`microservices/patch/docs/README.md`](../microservices/patch/docs/README.md)
- [Documentación de n8n](https://docs.n8n.io/)

---

**Última actualización:** 2026-12-05
**Estado:** diseño documentado; implementación pendiente de autorización.
