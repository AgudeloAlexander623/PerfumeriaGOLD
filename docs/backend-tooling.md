# Herramientas del backend — plan y seguimiento

| Campo | Valor |
|---|---|
| Estado | F0 completada; decisiones D1–D7 aprobadas |
| Fecha | 2026-12-13 |
| Rama | `docs/f0-baseline` |
| Alcance | Redis, Redocly CLI, Testcontainers + PostgreSQL, Prisma y k6/Artillery |
| Relacionados | [`testing.md`](testing.md), [ADR-0004](adr/0004-propiedad-datos.md), [ADR-0014](adr/0014-retiro-prisma-sql-parametrizado.md), [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) |

Este documento es el punto de seguimiento de la incorporación de las cinco tecnologías del backend. No sustituye a los ADR ni a [`testing.md`](testing.md): registra fases, decisiones, evidencias y riesgos.

---

## 1. Objetivo

Incorporar las tecnologías pendientes sin romper la beta ni contradecir decisiones ya aceptadas:

1. **Redocly CLI** para validar los cuatro contratos OpenAPI en CI.
2. **Prisma**: decidir entre retirarlo (recomendado) o adoptarlo.
3. **Testcontainers + PostgreSQL** para pruebas de integración con base de datos real.
4. **k6 o Artillery** para pruebas de carga básicas.
5. **Redis** para rate limit distribuido, solo si se escala el gateway a más de una instancia.

---

## 2. Línea base del backend — 2026-12-13

Ejecutada desde `Backend/` sobre el commit `eb34e7c` (antes de los commits de F0), con Node `v22.23.3`, npm `10.9.9` y Docker `29.10.0`.

| Comando | Resultado | Duración | Observaciones |
|---|---|---|---|
| `npm ci` | OK | 36 s | Instalación limpia respetando `package-lock.json` |
| `npm run lint` | OK | 13 s | 36 archivos; Biome se descarga con `npx -y` |
| `npm run typecheck` | OK | 2 s | Incluye `typecheck:contracts` |
| `npm run build` | OK | 1 s | `tsc -b` sin trabajo pendiente tras el typecheck |
| `npm test` | OK | 3 s | **7 archivos, 77 pruebas aprobadas** |
| `npm ls --depth=0` | OK | — | Confirma Prisma instalado y sin uso |

**Conclusión:** el baseline está en verde y las 77 pruebas documentadas siguen vigentes. No hay fallos previos que atribuir a las nuevas herramientas.

Evidencia local (no versionada): `/tmp/f0-baseline/{results,context,npm-ci,lint,typecheck,build,test,npm-ls}.log`.

### 2.1 Docker

| Verificación | Resultado |
|---|---|
| `docker info` | Daemon operativo, versión `29.10.0` |
| `docker run --rm hello-world` | OK; descarga y ejecución correctas |
| GitHub Actions | Los runners `ubuntu-latest` incluyen Docker; la validación efectiva se hará en F3 con Testcontainers |

---

## 3. Hallazgos de F0

1. **Prisma está instalado pero no se usa.** `prisma@7.10.1`, `@prisma/client@7.10.1` y `@prisma/adapter-pg@7.10.1` aparecen en `package.json` y en `npm ls`, pero no hay `schema.prisma` ni importaciones en el código.
2. **`node_modules` y `dist` están versionados.** Git rastrea 14.979 archivos de `Backend/node_modules` y 5.163 de `dist`. El build modifica artefactos rastreados, lo que ensucia el estado del repo. Debe corregirse en una tarea aparte (`chore/repo-hygiene`), no en F0.
3. **El lint no es reproducible sin red.** `npm run lint` usa `npx -y @biomejs/biome@1.9.4`; Biome no está fijado como `devDependency`.
4. **No hay validación de contratos.** Los cuatro OpenAPI existen en `docs/api/`, pero ningún job ejecuta Redocly.
5. **No hay pruebas contra PostgreSQL real.** La suite actual usa repositorios falsos; no cubre restricciones, transacciones ni concurrencia.
6. **No hay pruebas de carga.** No existen scripts, perfiles ni umbrales.
7. **Falta `presentaciones.stock` en los scripts de base de datos.** `Databases/init/003_catalog_db.sql` y `Databases/seeds/002_catalogo.sql` no la definen, pero el código de catálogo la consulta. Bloquea F3 y F4.
8. **La CI del backend no ejecuta `typecheck` ni `build`.** Tampoco valida OpenAPI.

---

## 4. Fases

| Fase | Entregable | Depende de | Estado | Puerta de salida |
|---|---|---|---|---|
| **F0** | Baseline, decisiones y ramas | — | Ejecutada; faltan decisiones | Baseline registrado y decisiones aprobadas |
| **F1** | Redocly validando los 4 contratos en CI | F0 | Pendiente | 0 errores de lint OpenAPI |
| **F2** | Prisma retirado | F0 | Pendiente | Build y pruebas verdes sin Prisma |
| **B0** | `stock` en `catalog_db` | Equipo de BD | Pendiente | Base limpia soporta catálogo y checkout |
| **F3** | Testcontainers + PostgreSQL | B0, F2 | Pendiente | Integración real en verde |
| **F4** | k6 + baseline de carga | B0, F3 | Pendiente | Reporte de carga y umbrales |
| **F5** | Redis para rate limit | F0 + decisión de escalado | Pospuesta | Dos gateways comparten el límite |

Secuencia recomendada: **F0 → F1 → F2 → B0 → F3 → F4 → F5**. F1, F2 y B0 pueden trabajarse en paralelo si hay disponibilidad.

---

## 5. Decisiones

| ID | Decisión | Recomendación | Estado |
|---|---|---|---|
| D1 | Prisma | Retirarlo; el código usa `pg` con SQL parametrizado | Aprobada 2026-12-13; ver [ADR-0014](adr/0014-retiro-prisma-sql-parametrizado.md) |
| D2 | Herramienta de carga | k6 | Aprobada 2026-12-13 |
| D3 | Redis | Posponerlo hasta tener más de una instancia del gateway | Aprobada 2026-12-13 |
| D4 | Alcance de Testcontainers | Catálogo + pedidos + gateway con upstream falso | Aprobada 2026-12-13 |
| D5 | Dueño del cambio `stock` | Equipo de base de datos | Aprobada 2026-12-13 |
| D6 | CI: `typecheck` y `build` | Añadirlos al job de backend en F1/F2 | Aprobada 2026-12-13 |
| D7 | Biome reproducible | Fijarlo como `devDependency` en una rama aparte | Aprobada 2026-12-13 |

Los ADR aceptados no se editan: cualquier cambio de rumbo se registra en un ADR nuevo.

---

## 6. Ramas de trabajo

| Fase | Rama |
|---|---|
| F0 | `docs/f0-baseline` |
| F1 | `ci/openapi-redocly` |
| F2 | `chore/backend-remove-prisma` |
| B0 | `fix/catalog-stock-schema` |
| F3 | `test/backend-testcontainers` |
| F4 | `test/backend-k6` |
| F5 | `feat/gateway-redis-rate-limit` |

Regla: una rama corta por fase, PR hacia `main`, CI verde y revisión antes de integrar.

---

## 7. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| `node_modules` y `dist` versionados | Ruido, PRs grandes, CI lenta | Tarea aparte de higiene del repo |
| Biome descargado con `npx` | Falla sin red | D7: fijarlo como dependencia |
| Falta `stock` | Bloquea F3/F4 | Ejecutar B0 antes de Testcontainers |
| Contratos con muchas advertencias | Redocly ruidoso | Corregir errores y documentar excepciones |
| Prisma mal retirado | Build o lockfile inconsistente | Grep + `npm ci` + build en CI |
| Testcontainers inestable | Pruebas lentas o intermitentes | Un contenedor, imagen fija, workers reducidos |
| k6 choca con rate limit/login | Resultados falsos | Entorno dedicado y tokens precargados |
| Redis añade estado | Disponibilidad y costo | Posponerlo; fallback a memoria |

---

## 8. Evidencia y reproducción

```bash
cd Backend
npm ci && npm run lint && npm run typecheck && npm run build && npm test
```

Registrar siempre commit, fecha, entorno y resultado. No versionar logs, credenciales ni datos personales.

---

## 9. Próximos pasos

1. Ejecutar **F1** (Redocly + `typecheck`/`build` en CI) y **F2** (retiro de Prisma).
2. Coordinar **B0** con el equipo de base de datos.
3. Abrir la tarea de higiene del repositorio para dejar de versionar `node_modules` y `dist`.
4. Abordar **F3**, **F4** y **F5** en el orden acordado.

**Última actualización:** 2026-12-13
