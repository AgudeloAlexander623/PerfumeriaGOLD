# Estrategia de pruebas — Perfumes GOLD

> **Estado:** redactado (2026-12-05). Los comandos del backend están verificados; la suite de seguridad requiere instalar las dependencias del proyecto.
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
| Frontend | Vitest / Playwright (propuesto) | Componentes y flujos de navegador; aún no configurado. |
| Integración | Docker Compose + PostgreSQL | Servicios reales y bases; limitado por los deltas pendientes. |

La beta prioriza los **18 casos `Must`**. Una prueba que no protege un caso de uso o un control de seguridad no es prioritaria.

---

## 2. Backend

```bash
cd Backend
npm install
npm test
```

Resultado verificado el **2026-12-05**:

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

> Las pruebas usan repositorios y clientes falsos cuando los deltas de [`data-contracts.md`](data-contracts.md) §5 aún no están aplicados en PostgreSQL. Un checkout real contra la base fallará hasta que el equipo de datos aplique esos cambios.

---

## 3. Servicio de seguridad

```bash
cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
python -m pytest -q
```

Última cifra reportada en una auditoría previa: **61 passed, 4 skipped**. No se reprodujo en este entorno porque el `.venv` raíz no tiene las dependencias del servicio; instálalas con `pip install -e '.[dev]'` antes de citar una cifra nueva.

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

Hoy **no hay suite de pruebas unitarias** en el frontend. Se propone añadir Vitest para componentes y Playwright para los flujos críticos (registro, login, catálogo, carrito y checkout) antes de la demo.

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

## 6. Integración continua (propuesta)

Aún no hay workflow de CI. La propuesta mínima para GitHub Actions:

```text
1. npm ci en Backend + npm run typecheck + npm test + npm run build
2. npm ci en Frontend + npm run build + npm run lint
3. pip install -e '.[dev]' en security-service + pytest
4. Validación de enlaces relativos de documentación
```

El gate debe bloquear el merge si falla cualquiera de los pasos. No se ejecutan migraciones ni se usan credenciales reales en CI.

---

## 7. Cobertura y criterios

| Área | Criterio propuesto | Estado |
|---|---|---|
| Backend | Build, typecheck y 77 pruebas en verde | Verificado 2026-12-05 |
| Seguridad | Suite completa en verde | Requiere dependencias |
| Frontend | Build y lint sin errores | Verificado 2026-12-05 |
| Contratos | Typecheck de contratos | Disponible |
| Cobertura | ≥ 70 % backend y ≥ 80 % seguridad | Propuesto, no configurado |

La cobertura es una guía, no un sustituto de pruebas de los casos `Must` y de los controles de [`security.md`](security.md).

---

## 8. Evidencia

Para cada entrega se registra:

- Comando ejecutado y fecha.
- Resultado (pruebas, build, lint).
- Enlace al workflow o captura.
- Limitaciones conocidas.

La tabla de evidencia de la beta está en [`beta-criteria.md`](beta-criteria.md) §8.

---

## 9. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `cryptography` ausente | Dependencias no instaladas | `pip install -e '.[dev]'` en `security-service`. |
| Pruebas de checkout fallan | Deltas de base de datos sin aplicar | Aplicar [`data-contracts.md`](data-contracts.md) §5. |
| `npm test` sin pruebas | Directorio incorrecto | Ejecutar desde `Backend/`. |
| Frontend sin tests | Suite no configurada | Usar `build` y `lint`; agregar Vitest/Playwright. |

---

**Última actualización:** 2026-12-05
