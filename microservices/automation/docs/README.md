# Automatización — n8n

Ficha del componente de automatización de **Perfumes GOLD**. Describe su propósito, alcance, estado y reglas. El diseño completo está en [`docs/automation.md`](../../../docs/automation.md).

> **Estado:** documentado/base. Existen plantillas de workflows A-01..A-05 (JSON, inactivos) y configuración local; falta validación, credenciales reales y operación E2E. Cualquier configuración o ejecución requiere autorización del Product Owner.
>
> **Bitácora:** [`bitacora.md`](bitacora.md) es un espacio de notas rápidas de los programadores. **No se edita desde la documentación**; este README es la ficha estable del componente.

---

## 1. Propósito

Automatizar tareas operativas de solo lectura —salud de servicios, stock bajo, resúmenes de pedidos y calidad de datos— sin tocar el camino crítico ni duplicar la lógica de los servicios.

## 2. Alcance

| Incluye | No incluye |
|---|---|
| Flujos programados de consulta. | Crear o modificar pedidos. |
| Avisos al equipo. | Cambiar stock, precios o roles. |
| Reportes agregados sin datos personales. | Enviar mensajes a clientes. |
| Validación de parámetros con FastAPI. | Reemplazar el gateway o los servicios. |

## 3. Tecnologías

| Tecnología | Uso | Estado |
|---|---|---|
| n8n | Orquestación y credenciales. | Instalación local aislada; plantillas/workflows A-01..A-05 (inactivos), pendientes de validación/E2E. |
| FastAPI + Pydantic | Validar y normalizar consultas. | Planeado. |
| PostgreSQL | Rol de solo lectura para agregados. | Planeado. |
| C++ | Utilidades fuera de línea. | Ver [`patch`](../../patch/docs/README.md). |

## 4. Flujos previstos

| ID | Flujo | Frecuencia | Efecto |
|---|---|---|---|
| A-01 | Salud de servicios | 15 minutos | Solo lectura |
| A-02 | Stock bajo | Diario | Solo lectura |
| A-03 | Resumen de pedidos | Diario | Solo lectura |
| A-04 | Carritos abandonados | Diario | Solo lectura |
| A-05 | Calidad del catálogo | Semanal | Solo lectura |

Ninguno está implementado. El detalle y los criterios están en [`docs/automation.md`](../../../docs/automation.md).

## 5. Reglas de seguridad

- n8n es interno: no se publica a internet.
- Los flujos iniciales no escriben en las bases ni en las APIs.
- Credenciales propias y mínimo privilegio; nunca en el repositorio.
- Reportes agregados o enmascarados; sin correos, direcciones, tokens ni contraseñas.
- Workflows exportados como JSON, revisados antes de activarse.
- Un fallo de n8n no afecta la tienda.

Ver [`docs/security.md`](../../../docs/security.md) y [ADR-0012](../../../docs/adr/0012-automatizacion-n8n.md).

## 6. Operación (cuando se autorice)

1. Configurar n8n en local con datos fuera de Git.
2. Definir variables de entorno y credenciales.
3. Implementar el validador FastAPI.
4. Activar A-01 o A-02 en modo de prueba.
5. Registrar evidencia y revisar que no haya escrituras.

## 7. Referencias

- [`docs/automation.md`](../../../docs/automation.md)
- [ADR-0012](../../../docs/adr/0012-automatizacion-n8n.md)
- [ADR-0013](../../../docs/adr/0013-cpp-utilidades-aisladas.md)
- [`docs/security.md`](../../../docs/security.md)
- [`docs/architecture.md`](../../../docs/architecture.md)
- [Documentación de n8n](https://docs.n8n.io/)

---

**Última actualización:** 2026-12-05
**Estado:** documentado; implementación pendiente.
