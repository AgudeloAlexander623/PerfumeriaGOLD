# Estrategia de pruebas — Perfumes GOLD

> **Estado:** CI fortalecida (2026-12-13). Las pruebas PostgreSQL de negocio y E2E siguen pendientes; la ejecución del workflow en GitHub aún debe aportar evidencia.
> **Alcance:** pruebas unitarias, de contrato y de integración de frontend, backend, servicio de seguridad y bases de datos.
> **Relacionados:** [`getting-started.md`](getting-started.md), [`beta-criteria.md`](beta-criteria.md), [`architecture.md`](architecture.md), [`api/README.md`](api/README.md).

---

## 1. Qué se prueba y con qué

| Nivel | Herramienta | Alcance |
|---|---|---|
| Unitario backend | Vitest 5 | Servicios, validaciones y rutas del backend. |
| Contrato backend | TypeScript | Tipos compartidos y contratos internos. |
| Unitario seguridad | pytest | Tokens, contraseñas, configuración, modelos y rutas de autenticación. |
| Contrato JWT | pytest | Compatibilidad de tokens entre Python y Node. |
| Frontend | Vitest / Testing Library | Hay pruebas unitarias/de componentes; Playwright no está configurado. |
| Integración | Docker Compose + PostgreSQL | Aún no hay pruebas de negocio contra PostgreSQL real. |

La beta prioriza los **18 casos `Must`**. Una prueba que no protege un caso de uso o un control de seguridad no es prioritaria.

---

## 2. Backend

```bash
cd Backend
npm install
npm test
```

Resultado verificado localmente el **2026-12-13**:

```text
Test Files  7 passed (7)
Tests       77 passed (77)
```

Otros comandos útiles:

```bash
npm run test:watch          # modo interactivo
npm run typecheck           # TypeScript + contratos
npm run typecheck:contracts # solo contratos
npm run build               # compilación completa
npx vitest run --coverage   # cobertura (opcional)
```

| Suite | Archivo |
|---|---|
| Gateway | `Backend/services/gateway/tests/gateway.test.ts` |
| Catálogo | `Backend/services/catalog/tests/catalog.test.ts` |
| Pedidos | `Backend/services/orders/tests/orders.test.ts` y `orders-routes.test.ts` |
| Compartido | `Backend/packages/shared/tests/*.test.ts` |
| Integración | `Backend/tests/services.test.ts` |

> Las pruebas de catálogo y pedidos usan dobles para repositorios o clientes, por lo que no verifican transacciones ni restricciones de PostgreSQL. `Backend/tests/services.test.ts` cubre healthchecks, no flujos de negocio. Las migraciones están integradas al arranque de bases nuevas; una base existente requiere aplicar los deltas de [`data-contracts.md`](data-contracts.md) de forma explícita.

---

## 3. Servicio de seguridad

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
python -m pytest -q
```

Última cifra reportada en una auditoría previa: **61 passed, 4 skipped**. No se volvió a ejecutar en esta validación local; CI instala las dependencias del servicio y debe confirmar el resultado.

> En el entorno local actual, el `.venv` de la raíz no tiene `cryptography`. Si `pytest` falla al cargar `conftest.py`, instala las dependencias del proyecto con `pip install -e '.[dev]'`; no instales paquetes globales.

| Suite | Qué cubre |
|---|---|
| `test_access_tokens.py` | Claims, expiración y firma. |
| `test_auth_api.py` | Registro, login, refresh, logout y perfil. |
| `test_config.py` | Validación de variables y entornos. |
| `test_db_contract.py` | Contrato con `security_db`. |
| `test_jwks.py` | Publicación de la clave pública. |
| `test_jwt_node_contract.py` | Compatibilidad Python ↔ Node. |
| `test_models.py` | Modelos `users` y `sessions`. |
| `test_passwords.py` | Argon2id y política de contraseñas. |
| `test_tokens.py` | Emisión y rotación de tokens. |

---

## 4. Frontend

```bash
cd Frontend
npm install
npm run build
npm run lint
```

Vitest y Testing Library ya están configurados y hay pruebas de componentes. No hay Playwright ni pruebas E2E. La aplicación monta únicamente la página de inicio; las features de perfil, carrito, checkout y pedidos siguen vacías, y el cliente HTTP no integra una sesión. Por tanto, los flujos E2E solicitados dependen de que esas funciones estén implementadas e integradas con el gateway.

Validación local del **2026-12-13**: lint correcto, **7 pruebas aprobadas** y build correcto.

---

## 5. Contratos y datos

```bash
cd Backend
npm run typecheck:contracts
```

Los contratos OpenAPI viven en [`docs/api/`](api/README.md). Un cambio de contrato debe actualizar, en el mismo pull request:

1. El archivo OpenAPI.
2. Los tipos o validaciones que lo consumen.
3. Las pruebas de contrato.
4. La documentación del caso de uso afectado.

---

## 6. Integración continua

```text
1. Backend: lint + typecheck + build + pruebas.
2. OpenAPI: lint de los cuatro contratos con Redocly CLI 2.91.0.
3. Frontend: lint + pruebas + build.
4. security-service: Ruff + pytest.
5. Compose: build y arranque del stack completo; healthchecks esperan esquemas listos, catálogo operativo, reejecución segura de migraciones y seed de 30 productos con stock estable al repetirse.
```

El workflow [`ci.yml`](../.github/workflows/ci.yml) corre en `push` y `pull_request` a `main`; cualquier paso fallido bloquea el resultado del workflow. El smoke test genera una clave JWT efímera y usa una base Compose aislada, sin credenciales ni datos de producción.

Validación local del **2026-12-13**: lint, typecheck, build y **77 pruebas backend** correctos; Redocly validó los cuatro OpenAPI sin errores (28 advertencias). No equivale a una ejecución del workflow remoto. El smoke de Compose pasó tras aplicar los deltas en el bootstrap y esperar que esquema y seed estuvieran listos.

---

## 7. Cobertura y criterios

| Área | Criterio propuesto | Estado |
|---|---|---|
| Backend | Lint, build, typecheck y 77 pruebas | Validado localmente; falta ejecución GitHub Actions |
| Seguridad | Ruff y suite pytest | Validación remota pendiente |
| Frontend | Build, lint y 7 pruebas | Validado localmente; falta ejecución GitHub Actions |
| Contratos | Typecheck y lint OpenAPI | Validado localmente sin errores; 28 advertencias |
| Stack | Compose saludable y seed repetible | Smoke local aprobado: APIs 2xx; 30 productos y 900 unidades sin cambios al repetir seed |
| Cobertura | ≥ 70 % backend y ≥ 80 % seguridad | Propuesto, no configurado |

La cobertura es una guía, no un sustituto de pruebas de los casos `Must` y de los controles de [`security.md`](security.md).

---

## 8. Evidencia

Para cada entrega se registra:

- Comando ejecutado y fecha.
- Resultado (pruebas, build, lint).
- Enlace a la ejecución de GitHub Actions (el resultado local no reemplaza esta evidencia).
- Salida de healthchecks, endpoint de catálogo y conteo del seed antes/después de repetirlo.
- URL HTTPS pública y certificado válido cuando se seleccione proveedor y dominio.
- Limitaciones conocidas.

La tabla de evidencia de la beta está en [`beta-criteria.md`](beta-criteria.md) §8.

---

## 9. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `cryptography` ausente | Dependencias no instaladas | `pip install -e '.[dev]'` en `security-service`. |
| No se reproducen fallos de checkout en pruebas | Las pruebas actuales usan dobles, no PostgreSQL | Ejecutar la futura suite de integración con una base aislada y migraciones aplicadas. |
| `npm test` sin pruebas | Directorio incorrecto | Ejecutar desde `Backend/`. |
| No se puede ejecutar E2E desde la web | Flujos del frontend y Playwright pendientes | Completar primero la integración de UI con el gateway; después configurar Playwright. |

---

## 10. Plan de ejecución — integración PostgreSQL, E2E y auditoría

**Estado:** propuesto, pendiente de autorización para implementar. Este plan no representa trabajo ya realizado.

### Fases

1. **Preparar el entorno aislado.** Levantar PostgreSQL mediante Compose en un proyecto/base exclusivos de pruebas; aplicar migraciones y seed reproducible. Crear datos de prueba deterministas y limpiar o recrear la base entre ejecuciones. No usar credenciales ni datos de producción.
2. **Añadir integración de backend contra PostgreSQL real.** Probar migraciones y seed repetible; en catálogo y pedidos, verificar restricciones, consultas, transacciones, reserva de stock y rollback, idempotencia, snapshots, historial de estados y persistencia de auditoría. En seguridad, verificar registro/login, sesiones, refresh y revocación en su base real. Mantener los tests unitarios con dobles para la lógica aislada.
3. **Cerrar el contrato y la agregación de auditoría.** Alinear primero CU-23 y OpenAPI. Exponer la consulta interna de auditoría de pedidos; crear la ruta administrativa del gateway con fan-out paralelo a catálogo y pedidos, autenticación admin y secreto interno inyectado por el servidor (nunca recibido ni reenviado desde el navegador). Definir filtros, orden/paginación y metadatos de disponibilidad. Ante una fuente caída, devolver resultados parciales con aviso, conforme a CU-23; cubrir acceso `403`, filtros, ambas fuentes y fallo parcial.
4. **Desbloquear y automatizar E2E web.** Antes de probarlos, implementar/integrar en el frontend las pantallas y llamadas requeridas; hoy esta fase está bloqueada por la landing y features vacías. Configurar Playwright contra el stack completo y cubrir: registro/login/logout; catálogo; carrito invitado, autenticado y fusión; direcciones y checkout simulado; doble envío/idempotencia y falta de stock; permisos admin/cliente; aislamiento entre usuarios e IDOR en pedidos, direcciones y carrito; consulta de auditoría y fallo parcial.
5. **Ejecutar en CI y guardar evidencia.** Ejecutar unitarias, integración PostgreSQL, E2E y validación de contratos en etapas separadas. Publicar comandos, resultados y limitaciones; nunca permitir que los tests dependan de servicios o datos reales.

### Puertas de salida

- Una base limpia se inicializa y carga el seed de forma repetible.
- Los tests de integración conectan a PostgreSQL real y verifican atomicidad, stock, idempotencia e historial/auditoría, no solo respuestas HTTP.
- Los E2E recorren los flujos desde navegador y demuestran aislamiento de usuarios y controles de rol.
- Auditoría prueba acceso admin, filtros, orden estable y respuesta parcial explícita si falla un servicio.
- Los resultados son reproducibles localmente y en CI, sin secretos ni datos reales.

**Bloqueo conocido:** no iniciar E2E de negocio hasta completar la integración del frontend con el gateway. La agregación pública de auditoría también requiere cerrar su contrato antes de implementar el handler.

**Última actualización:** 2026-12-13
