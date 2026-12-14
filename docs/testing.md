# Estrategia de pruebas — Perfumes GOLD

> **Estado:** suites de integración PostgreSQL y E2E con Playwright implementadas; validar localmente y en GitHub Actions.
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
| Frontend | Vitest / Testing Library | Componentes y lógica de interfaz. |
| Integración | Vitest + PostgreSQL 16 en Docker Compose | Migraciones, seed, stock concurrente, rollback, idempotencia e historial. |
| E2E | Playwright / Chromium | Catálogo, carrito invitado, registro, fusión, checkout, pedidos y fallos. |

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
ruff check app tests
python -m pytest -q
```

Las pruebas usan SQLite temporal; el envío de recuperación se sustituye por un transporte SMTP falso. Para probar recuperación manualmente, configura SMTP en `.env`; nunca se expone el token en logs.

> En el entorno local actual, el `.venv` de la raíz no tiene `cryptography`. Si `pytest` falla al cargar `conftest.py`, instala las dependencias del proyecto con `pip install -e '.[dev]'`; no instales paquetes globales.

| Suite | Qué cubre |
|---|---|
| `test_access_tokens.py` | Claims, expiración y firma. |
| `test_auth_api.py` | Registro, login, refresh y logout. |
| `test_config.py` | Validación de variables y entornos. |
| `test_db_contract.py` | Contrato con `security_db`. |
| `test_email.py` | Entrega SMTP cifrada del token de recuperación. |
| `test_jwks.py` | Publicación de la clave pública. |
| `test_jwt_node_contract.py` | Compatibilidad Python ↔ Node. |
| `test_models.py` | Modelos de usuarios, sesiones y recuperación. |
| `test_passwords.py` | Argon2id y política de contraseñas. |
| `test_password_reset_api.py` | Cambio, recuperación, expiración y revocación de sesiones. |
| `test_profile_api.py` | Edición exclusiva del nombre del perfil. |
| `test_tokens.py` | Emisión y rotación de tokens. |

---

## 4. Frontend y E2E

```bash
cd Frontend
npm install
npm run build
npm run lint
npm run test
```

Los E2E requieren el stack real levantado mediante `scripts/run-e2e.sh`; el script prepara un proyecto Compose aislado y lo elimina al finalizar. Para configurarlo:

```bash
cp .env.e2e.example .env.e2e
cd Backend && npm run jwt:keys
# Copia la clave privada Base64 generada a JWT_PRIVATE_KEY en .env.e2e.
cd ..
scripts/run-e2e.sh
```

El runner usa `docker-compose.yml` junto con `docker-compose.test.yml`, expone PostgreSQL en el puerto de pruebas, eleva los límites de solicitudes solo para este gateway aislado y ejecuta primero integración y luego Playwright. Requiere Docker Compose, Node.js 22+ y npm. `.env.e2e` está ignorado por Git; no copies credenciales del entorno habitual.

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
5. Compose de pruebas: stack completo aislado, healthchecks, endpoints y repetición segura de migraciones/seed.
6. Integración: PostgreSQL real para concurrencia, rollback, idempotencia e historial.
7. E2E: Chromium recorre flujos del cliente contra el stack real.
```

El workflow [`ci.yml`](../.github/workflows/ci.yml) corre en `push` y `pull_request` a `main`. El job Compose genera una llave JWT efímera, usa proyecto y volumen exclusivos, instala Chromium, ejecuta las suites y elimina el entorno con `down --volumes`. Una ejecución local no sustituye la evidencia del workflow remoto.

---

## 7. Cobertura y criterios

| Área | Criterio propuesto | Estado |
|---|---|---|
| Backend | Lint, build, typecheck y 77 pruebas | Validado localmente; falta ejecución GitHub Actions |
| Seguridad | Ruff y suite pytest | Validación remota pendiente |
| Frontend | Build, lint y 7 pruebas | Validado localmente; falta ejecución GitHub Actions |
| Contratos | Typecheck y lint OpenAPI | Validado localmente sin errores; 28 advertencias |
| Stack | Compose saludable y seed repetible | Configurado en CI; pendiente validar ejecución |
| Integración | PostgreSQL real: stock, rollback, idempotencia e historial | Configurado; pendiente validar ejecución |
| E2E | Flujos del cliente y errores en Chromium | Configurado; pendiente validar ejecución |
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
| No conecta integración a PostgreSQL | Stack no levantado o `TEST_POSTGRES_URL` incorrecta | Usa `scripts/run-e2e.sh` o configura una base de pruebas aislada accesible desde el host. |
| `npm test` sin pruebas | Directorio incorrecto | Ejecutar desde `Backend/`. |
| Playwright no encuentra Chromium | Navegador no instalado | Ejecuta `cd Frontend && npx playwright install chromium`. |
