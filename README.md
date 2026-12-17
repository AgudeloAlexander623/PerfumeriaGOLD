# Perfumes GOLD

Tienda online de perfumes creada como proyecto académico. La experiencia está inspirada en **MercadoLibre**: una persona puede registrarse, iniciar sesión, armar su propio carrito, registrar una dirección de envío y simular una compra.

> **Importante:** es un simulador académico. No cobra dinero real, no emite facturas electrónicas y no envía productos reales.

**Estado actual:** el proyecto ya dejó la fase de solo planeación. Cuenta con la **landing page funcional**, los esquemas SQL de las tres bases, **25 casos de uso**, **8 diagramas**, backend con rutas de negocio y servicio de seguridad con JWT/JWKS. Los cuatro contratos OpenAPI están alineados con las rutas implementadas y ADR-0005 acepta comunicación directa de `orders` a `catalog` por red privada. Las funciones aún sin handler y la agregación de auditoría se registran como pendientes; las bases existentes requieren aplicar explícitamente los deltas de datos. La **automatización está documentada con plantillas/workflows base inactivos, pendiente de validación/E2E**. Véase [Estado actual del proyecto](#3-estado-actual-del-proyecto).

---

## Tabla de contenido

1. [¿Qué es este proyecto?](#1-qué-es-este-proyecto)
2. [Equipo](#2-equipo)
3. [Estado actual del proyecto](#3-estado-actual-del-proyecto)
4. [Estructura del repositorio](#4-estructura-del-repositorio)
5. [Tecnologías utilizadas](#5-tecnologías-utilizadas)
6. [¿Cómo funcionará la aplicación?](#6-cómo-funcionará-la-aplicación)
7. [Bases de datos](#7-bases-de-datos)
8. [Cómo ejecutar el proyecto](#8-cómo-ejecutar-el-proyecto)
9. [Flujos principales](#9-flujos-principales)
10. [Seguridad](#10-seguridad)
11. [Reglas y alcance del proyecto](#11-reglas-y-alcance-del-proyecto)
12. [Cómo colaborar](#12-cómo-colaborar)
13. [Documentación](#13-documentación)
14. [Cronograma](#14-cronograma)
15. [Glosario para principiantes](#15-glosario-para-principiantes)
16. [Instrucciones para asistentes de IA](#16-instrucciones-para-asistentes-de-ia)
17. [Enlaces de referencia](#17-enlaces-de-referencia)
18. [Guia de instalacion](docs/Instalacion.md)

---

## 1. ¿Qué es este proyecto?

Perfumes GOLD será una página web para explorar y comprar perfumes. El proyecto busca parecerse a una tienda real, pero con fines educativos.

La aplicación permitirá:

- Ver un catálogo de perfumes con marcas, presentaciones y precios de referencia en pesos colombianos (COP).
- Buscar y filtrar productos por marca, género y familia olfativa.
- Registrarse e iniciar sesión.
- Tener un carrito de compras asociado a cada usuario.
- Guardar una o más direcciones de envío.
- Simular el checkout y generar un pedido.
- Consultar el historial de pedidos.
- Administrar el catálogo desde un panel protegido para administradores.
- Mostrar la sección de ventas al por mayor como **"Próximamente"**.

Más adelante, una aplicación móvil podrá consumir la misma API sin reescribir la lógica del negocio.

### ¿Qué significa que sea un monorepo?

Un **monorepo** es un solo repositorio de Git que contiene varios proyectos relacionados. En este caso conviven el frontend, los servicios del backend, la base de datos, la seguridad y la futura aplicación móvil.

La ventaja es que todo el equipo trabaja en un mismo lugar y los cambios se revisan juntos. La regla principal es mantener cada parte separada y con una responsabilidad clara.

### ¿Qué significa que use microservicios?

Un **microservicio** es un pequeño programa con una responsabilidad concreta. En lugar de tener un solo programa gigante, el proyecto se divide en varios servicios especializados:

- Uno se encarga de la seguridad y las sesiones.
- Otro del catálogo de perfumes.
- Otro de los pedidos.
- Un **gateway** recibe todas las peticiones y las dirige al servicio correcto.

Es parecido a un centro comercial: el usuario entra por una puerta principal (gateway) y cada local (servicio) atiende lo que le corresponde.

---

## 2. Equipo

| Nombre completo | Carrera | Rol | Código de estudiante |
|---|---|---|---|
| Jessid Agudelo | T.D.S. | Backend Developer | 2478460 |
| Angel Torres Panesso | T.D.S. | BBDD y Design | Pendiente |
| Alejandro Rojas Serna | T.D.S. | FrontEnd y Pruebas | Pendiente |
| Daniel Rey Cardona | T.D.S. | FrontEnd y Pruebas | Pendiente |

> Pendiente los codigos

---

## 3. Estado actual del proyecto

Resumen de qué existe **hoy** en el repositorio (el backend se desarrolla en la rama `Alex_Backend_development`):

| Área | Estado | Detalle |
|---|---|---|
| Frontend web | ✅ Landing page funcional | React 19 + Vite + TypeScript + Tailwind; barra de navegación, hero, "cómo funciona", catálogo destacado y pie de página ([`Frontend/`](Frontend/)) |
| Bases de datos | ✅ Esquemas completos | Scripts SQL de creación de `security_db`, `catalog_db` y `orders_db`, seed de roles y diagramas ER en Draw.io ([`Databases/`](Databases/)) |
| Casos de uso | ✅ Redactados | 25 casos (CU-01 a CU-25) priorizados con MoSCoW: 18 Must, 6 Should, 1 Could ([`docs/use-cases/`](docs/use-cases/)) |
| Diagramas | ✅ SVG publicados | 8 diagramas en SVG: contexto, contenedores, autenticación, catálogo, carrito, checkout, pedidos y administración; las fuentes Mermaid no están versionadas ([`docs/diagrams/`](docs/diagrams/)) |
| Backend | ✅ Funcional | Workspace npm con `gateway`, `catalog` y `orders`; Fastify 5 + TypeScript 7 + Zod; rutas implementadas y contratos OpenAPI alineados; agregación pública de auditoría pendiente |
| Servicio de seguridad | ✅ Rutas implementadas | Python + FastAPI con emisor RS256/JWKS, registro, login, refresh/logout, cambio y recuperación de contraseña, perfil editable y migraciones; cubierto por pruebas de API, faltan E2E de navegador |
| Automatización | 🔨 Base documentada | n8n + validador FastAPI + utilidades C++ aisladas; **solo lectura** y fuera del camino crítico. Existen plantillas y workflows A-01..A-05 (inactivos); pendiente validación/credenciales y operación E2E ([`docs/automation.md`](docs/automation.md)) |
| App móvil | 📋 Planeada | Consumirá la misma API a través del gateway; fuera de la beta |
| Infraestructura | 🔨 Disponible local + Render preparado | Compose raíz para frontend, gateway, servicios y las tres bases; Blueprint Render Opción A (`render.yaml`) y runbook listos, pendiente aplicar en Render; `infra/n8n` aislado (plantillas/workflows base, inactivos) |
| CI/CD | ✅ Configurado | `ci.yml` (lint, typecheck, build, pruebas, contratos, smoke Compose) y `release-ghcr.yml` (5 imágenes a GHCR) en verde para `ce453ac`; despliegue Render manual con [`render.yaml`](render.yaml) |

> El pago siempre es **simulado** (`pagos.metodo = 'simulado'`, `estado = 'aprobado_simulado'`): no se integra ninguna pasarela real.

---

## 4. Estructura del repositorio

La estructura está organizada por áreas y por servicio. Cada carpeta tiene una única responsabilidad.

```text
PerfumesGOLD/
├── Backend/
│   ├── package.json                 # Workspace npm del backend
│   ├── package-lock.json
│   ├── tsconfig.base.json           # Configuración TypeScript compartida
│   ├── services/
│   │   ├── gateway/                 # Punto único de entrada a la API
│   │   │   ├── src/                 # Código del servicio
│   │   │   ├── tests/               # Pruebas automáticas
│   │   │   └── package.json
│   │   ├── catalog/                 # Marcas, productos, presentaciones, precios y stock
│   │   │   ├── src/
│   │   │   ├── tests/
│   │   │   └── package.json
│   │   └── orders/                  # Carrito, checkout, pedidos y direcciones
│   │       ├── src/
│   │       ├── tests/
│   │       └── package.json
│   ├── packages/shared/             # Utilidades compartidas (@perfumesgold/shared)
│   └── docs/                        # Plan y notas de trabajo del backend
├── Frontend/                         # Landing page funcional (React + Vite + Tailwind)
│   ├── public/                       # Favicon e iconos públicos
│   ├── src/
│   │   ├── components/               # Navbar, Hero, HowItWorks, FeaturedCatalog, Footer
│   │   ├── pages/                    # Home
│   │   ├── features/                 # auth/, cart/, catalog/, checkout/, orders/, profile/
│   │   ├── hooks/ · layouts/ · lib/ · services/ · store/ · styles/ · types/
│   │   └── index.css                 # Tailwind CSS 4
│   ├── docs/                         # Documentación del frontend
│   └── tests/
├── microservices/
│   └── security/
│       ├── docs/                     # Documentación del servicio de seguridad
│       └── security-service/
│           ├── alembic.ini           # Configuración de migraciones
│           ├── migrations/           # Migraciones versionadas de security_db
│           └── app/                  # API, dominio, persistencia y servicios
├── Databases/
│   ├── init/                         # 001-004: creación de BDs y tablas (SQL)
│   ├── seeds/                        # 001_roles.sql: roles 'cliente' y 'admin'
│   ├── migrations/                   # Cambios globales; security-service mantiene las suyas en Alembic
│   └── docs/                         # README + diagramas ER Draw.io de las 3 BDs
├── movil/                            # Futura aplicación móvil
│   ├── src/
│   ├── tests/
│   └── docs/
├── docs/                             # Documentación global del proyecto
│   ├── README.md                     # Índice general de la documentación
│   ├── architecture.md               # Arquitectura y requisitos no funcionales
│   ├── security.md                   # Amenazas, controles y pruebas
│   ├── diagrams/                     # 8 diagramas SVG (fuentes Mermaid no versionadas)
│   ├── use-cases/                    # 25 casos de uso + README + RESUMEN
│   ├── adr/                          # Decisiones de arquitectura
│   └── api/                          # Contratos OpenAPI
├── infra/
│   ├── docker/                       # Docker y Docker Compose (pendiente)
│   └── kubernetes/                   # Manifiestos para una fase posterior
├── .github/workflows/                # CI (pendiente)
├── postgres_local.session.sql        # Artefacto de sesión de SQLTools en VS Code (vacío)
└── README.md
```

### ¿Qué es un archivo `.gitkeep`?

Git no guarda carpetas vacías. Para que una carpeta nueva aparezca en GitHub, se coloca dentro un archivo vacío llamado `.gitkeep`.

Ese archivo **no es código**: solo indica "esta carpeta debe conservarse". Cuando la carpeta tenga archivos reales, el `.gitkeep` puede eliminarse.

### Reglas de la estructura

- Cada microservicio es dueño de su código y sus pruebas; su documentación se centraliza en `docs/`.
- Cada servicio tiene su propia base de datos; no se comparten tablas.
- El gateway es el único servicio público.
- La documentación global vive en `docs/`.
- La infraestructura y los despliegues viven en `infra/`.
- Los archivos de cada componente se agregan dentro de su carpeta, no en la raíz.

---

## 5. Tecnologías utilizadas

| Tecnología | Versión | Dónde se usa | Para qué sirve | Estado |
|---|---|---|---|---|
| Vite | 8 | Frontend | Crear y ejecutar la aplicación web de forma rápida | ✅ En uso |
| React | 19 | Frontend | Construir la interfaz por componentes | ✅ En uso |
| TypeScript | 6 | Frontend (y backend) | JavaScript con tipos para reducir errores | ✅ En uso |
| Tailwind CSS | 4 | Frontend | Crear estilos de forma rápida y consistente | ✅ En uso |
| ESLint | 10 | Frontend | Detectar errores y mantener consistencia | ✅ En uso |
| React Router | — | Frontend | Navegar entre páginas sin recargar el sitio | 📋 Propuesto |
| TanStack Query | — | Frontend | Manejar datos que vienen de la API | 📋 Propuesto |
| Zustand | — | Frontend | Manejar estado global, por ejemplo el carrito | 📋 Propuesto |
| Node.js | ≥ 22 | Backend | Ejecutar JavaScript en el servidor | ✅ Confirmado |
| Fastify | 5 | Backend | Framework para construir la API (elegido sobre NestJS) | ✅ En uso (backend) |
| TypeScript (backend) | 7 | Backend | Tipos estrictos compartidos entre servicios | ✅ En uso (backend) |
| Prisma | 7 | Bases de datos | Gestionar modelos y migraciones (elegido sobre Drizzle) | 🔨 Instalado (rama backend) |
| Zod | 4 | Backend | Validar los datos que entran y salen | ✅ En uso (validación de entorno) |
| jose (JWT) | 6 | Backend | Validar tokens firmados RS256 en el gateway | 🔨 Instalado (rama backend) |
| Vitest | 5 | Backend y frontend | Pruebas unitarias | ✅ En uso en backend |
| Python | 3.12 | Seguridad | Lenguaje del servicio de autenticación | ✅ En uso |
| FastAPI | — | Seguridad | Framework para construir la API de seguridad | ✅ En uso |
| Pydantic | — | Seguridad | Validar los datos que entran y salen | ✅ En uso |
| JWT RS256 | — | Seguridad | Identificar al usuario mediante tokens firmados | ✅ En uso (emisor y validador) |
| SQLAlchemy | 2.x | Seguridad | ORM asíncrono de `security_db` | ✅ En uso |
| asyncpg | 0.30+ | Seguridad | Driver PostgreSQL asíncrono | ✅ En uso |
| Alembic | 1.x | Seguridad | Migraciones versionadas de `security_db` | ✅ En uso |
| Argon2id | — | Seguridad | Guardar contraseñas de forma segura | 📋 Decidido; pendiente de instalar |
| PostgreSQL | 15+ | Bases de datos | Guardar información relacional | ✅ En uso (esquemas y `security_db`) |
| Docker / Compose | — | Infraestructura | Ejecutar el proyecto en contenedores | ✅ Implementado en backend |
| GitHub Actions | — | Infraestructura | Ejecutar pruebas automáticas en cada cambio | 📋 Propuesto |
| n8n | — | Automatización | Orquestar flujos internos y avisos | 📋 Planeado (instalación local de evaluación) |
| FastAPI (validador) | — | Automatización | Validar y normalizar las consultas de los flujos | 📋 Planeado (servicio nuevo) |
| C++ (g++, CMake, Ninja, Conan) | — | Utilidades | Parches y procesamiento aislado fuera de línea | 📋 Planeado (toolchain local) |
| Playwright | — | Frontend | Pruebas de flujo en el navegador | 📋 Propuesto |
| pytest | — | Seguridad | Pruebas automáticas en Python | ✅ En uso |
| OpenAPI | 3.1 | Documentación | Describir los contratos de la API | ✅ Confirmado |
| Mermaid | — | Documentación | Crear diagramas dentro de Markdown | ✅ En uso |
| Markdown + ADR | — | Documentación | Documentar el proyecto y sus decisiones | ✅ En uso |

### ¿Por qué estas tecnologías?

- **React + Vite:** permiten una aplicación web moderna sin la complejidad de otros frameworks.
- **TypeScript:** ayuda a detectar errores antes de ejecutar el código.
- **Node.js:** mantiene el mismo lenguaje en la mayor parte del backend.
- **Fastify:** framework ligero y rápido, con buen soporte de plugins (CORS, helmet, rate limit, proxy).
- **Python + FastAPI:** aísla la seguridad y facilita la validación de datos.
- **PostgreSQL:** es confiable para productos, precios, stock, usuarios y pedidos.
- **Docker:** permite que todo el equipo trabaje en un entorno parecido y facilita el despliegue.

### Tecnologías planeadas para automatización

La automatización está **documentada** y tiene **plantillas/workflows A-01..A-05 base (inactivos)**; falta validación, credenciales reales y operación E2E. No es requisito de la beta y no interviene en la búsqueda, el carrito ni el checkout.

- **n8n:** orquesta flujos internos de solo lectura y avisos al equipo.
- **Validador FastAPI:** valida y normaliza las consultas antes de llamar a las APIs; es un servicio nuevo, distinto de `microservices/security/security-service`.
- **C++ aislado:** se usará solo para parches y utilidades fuera de línea, nunca dentro de la API.
- **PostgreSQL de solo lectura:** rol separado para reportes agregados.

Ver [`docs/automation.md`](docs/automation.md), [ADR-0012](docs/adr/0012-automatizacion-n8n.md) y [ADR-0013](docs/adr/0013-cpp-utilidades-aisladas.md).

---

## 6. ¿Cómo funcionará la aplicación?

```mermaid
flowchart LR
    U[Usuario] --> W[Frontend web<br/>React + TypeScript]
    W --> G[Gateway<br/>Node.js + TypeScript]
    M[App móvil futura] -.-> G
    G --> S[Security Service<br/>Python + FastAPI]
    G --> C[Catalog Service<br/>Node.js + TypeScript]
    G --> O[Order Service<br/>Node.js + TypeScript]
    S --> DB1[(security_db)]
    C --> DB2[(catalog_db)]
    O --> DB3[(orders_db)]
```

En palabras sencillas:

1. El usuario interactúa con la página web.
2. La página envía las peticiones al **gateway**.
3. El gateway decide qué servicio debe responder.
4. Cada servicio consulta únicamente su propia base de datos.
5. El servicio de seguridad entrega los tokens que identifican al usuario.
6. La respuesta vuelve al frontend y se muestra en pantalla.

### Principios de arquitectura

- **API-first:** toda la lógica se consume por API. La web y el futuro móvil usan los mismos contratos.
- **Contratos versionados:** las rutas usan el prefijo `/api/v1`.
- **Una base de datos por servicio:** `security_db`, `catalog_db` y `orders_db`.
- **Sin tablas compartidas:** cada servicio es dueño de su información.
- **Referencias lógicas entre bases:** los `usuario_id` y `presentacion_id` que cruzan bases de datos no usan llave foránea física (PostgreSQL no permite FK entre bases distintas); la integridad la garantiza cada servicio.
- **Snapshots en pedidos:** el pedido guarda una copia del nombre, la presentación, el precio y la dirección usados en el momento de la compra.
- **Solo el gateway es público:** los servicios internos y PostgreSQL no se exponen a internet.
- **Docker desde el inicio:** cada servicio tendrá su propio Dockerfile.
- **Simplicidad:** sin Kafka, service mesh ni event sourcing en esta fase.

---

## 7. Bases de datos

El motor es **PostgreSQL**. Hay **una base de datos por microservicio** y todas las tablas usan **UUID** como llave primaria (`gen_random_uuid()`).

| Base de datos | Dueño | Responsabilidad | Script | Diagrama ER |
|---|---|---|---|---|
| `security_db` | Security Service | Usuarios, roles, tokens de refresco y auditoría | [`Databases/init/002_security_db.sql`](Databases/init/002_security_db.sql) | [`er-security_db.drawio`](docs/diagrams/er-security_db.drawio) |
| `catalog_db` | Catalog Service | Marcas, familias olfativas, productos y presentaciones | [`Databases/init/003_catalog_db.sql`](Databases/init/003_catalog_db.sql) | [`er-catalog_db.drawio`](docs/diagrams/er-catalog_db.drawio) |
| `orders_db` | Orders Service | Direcciones, carrito, pedidos, ítems y pagos | [`Databases/init/004_orders_db.sql`](Databases/init/004_orders_db.sql) | [`er-orders_db.drawio`](docs/diagrams/er-orders_db.drawio) |

### 7.1 `security_db` — identidad y auditoría

| Tabla | Propósito |
|---|---|
| `users` | Cuentas: correo único (`CITEXT`), hash de contraseña, rol (`customer`/`admin`), estado y último inicio de sesión |
| `sessions` | Refresh tokens opacos por dispositivo: hash SHA-256, familia de rotación, expiración, revocación y sesión sustituta |

```mermaid
erDiagram
    users ||--o{ sessions : renueva
```

> La implementación operativa sigue el modelo de [ADR-0009](docs/adr/0009-sesiones-refresh-cookies.md) y vive en [`microservices/security/security-service/migrations/versions/0001_create_identity_tables.py`](microservices/security/security-service/migrations/versions/0001_create_identity_tables.py). El script [`Databases/init/002_security_db.sql`](Databases/init/002_security_db.sql) conserva el diseño SQL original (`usuarios`, `tokens_refresco`, etc.) y debe conciliarse con el ADR antes de usarse en un despliegue.

### 7.2 `catalog_db` — productos y precios

| Tabla | Propósito |
|---|---|
| `marcas` | Marcas de perfumes (nombre, slug, activa) |
| `familias_olfativas` | Clasificación aromática (floral, amaderada, cítrica, etc.) |
| `productos` | Perfumes con marca, familia olfativa, nombre, slug, descripción, género (`hombre`/`mujer`/`unisex`) e imagen |
| `presentaciones` | Tamaños por producto: SKU único, `tamano_ml` (> 0) y `precio_cop NUMERIC(12,2)`; única combinación producto + tamaño |

```mermaid
erDiagram
    marcas ||--o{ productos : fabrica
    familias_olfativas ||--o{ productos : clasifica
    productos ||--o{ presentaciones : se vende en
```

### 7.3 `orders_db` — compras y envíos

| Tabla | Propósito |
|---|---|
| `direcciones` | Direcciones de envío por usuario (departamento, ciudad, dirección, referencias, principal) |
| `carritos` | Un carrito por usuario (`usuario_id` único) |
| `items_carrito` | Productos en el carrito; referencia lógica a `presentaciones` de `catalog_db` |
| `pedidos` | Pedido con estado (`pagado_simulado` / `cancelado`), total en COP y **snapshot** de la dirección de envío |
| `items_pedido` | **Snapshot** de cada producto comprado (nombre, marca, tamaño y precio del momento de la compra) |
| `pagos` | Pago simulado: método `simulado`, estado `aprobado_simulado` |

```mermaid
erDiagram
    carritos ||--o{ items_carrito : contiene
    pedidos ||--o{ items_pedido : contiene
    pedidos ||--o{ pagos : "se paga con"
    direcciones ||--o{ pedidos : se usa como snapshot
```

### Datos iniciales (seed)

[`Databases/seeds/001_roles.sql`](Databases/seeds/001_roles.sql) inserta los roles **`cliente`** y **`admin`** en `security_db` de forma idempotente (`ON CONFLICT DO NOTHING`).

---

## 8. Cómo ejecutar el proyecto

> Esta sección cubre el arranque local. La automatización (n8n) está documentada aparte y no forma parte del camino crítico; ver [`docs/automation.md`](docs/automation.md).

### 8.0 Guía rápida para revisión (PO)

> El despliegue en Render usa la **Opción A ($0)**: frontend static site, 4 web free y una sola Postgres free con 3 bases lógicas. Guía: [`docs/deploy-render.md`](docs/deploy-render.md); evidencia y checklist de cierre: [`docs/render-evidence.md`](docs/render-evidence.md). Archivos clave: `.github/workflows/ci.yml`, `.github/workflows/release-ghcr.yml`, `render.yaml` y `scripts/`.

**1) Ejecutar el proyecto completo (Linux/WSL, recomendado):**
```bash
git checkout main
cp .env.example .env
cd Backend && npm install && npm run jwt:keys && cd ..
# pega JWT_PRIVATE_KEY en .env
docker compose up --build
```
Verificación: Frontend http://localhost:5173 · Gateway http://localhost:3000/health · Security http://localhost:8000/.well-known/jwks.json. Detener: `docker compose down` (no usar `-v`).

**2) Verificar calidad localmente (linters/pruebas):**
```bash
cd Backend && npm ci && npm run lint && npm run typecheck && npm run test
cd ../Frontend && npm ci && npm run lint && npm run test && npm run build
cd ../microservices/security/security-service && pip install -e ".[dev]" && ruff check app tests && pytest -q
```

**3) CI/CD (GitHub Actions):** al abrir PR a `main` corre `CI` (`ci.yml`). Al hacer merge/push a `main` corre `Release images to GHCR` (`release-ghcr.yml`) y publica: `ghcr.io/agudeloalexander623/perfumes-{gateway,catalog,orders,security,frontend}`. Requiere en GitHub: permiso Actions `packages: write` y variable `VITE_API_URL` con la URL pública del gateway.

**Evidencia (CI/GHCR, 2026-12-16):** [`CI` run 49954947745](https://github.com/AgudeloAlexander623/PerfumeriaGOLD/actions/runs/49954947745) y [`Release images to GHCR` run 49954947809](https://github.com/AgudeloAlexander623/PerfumeriaGOLD/actions/runs/49954947809) → `Success` (commit `ce453ac`, 5/5 jobs): `perfumes-gateway`, `perfumes-catalog`, `perfumes-orders`, `perfumes-security`, `perfumes-frontend`.

**4) Despliegue en Render (Opción A):** aplicar `render.yaml` como Blueprint, inicializar la base (`scripts/init_render_db.py`), generar/cargar secretos (`scripts/generate_render_secrets.py`), y desplegar en orden security → catalog/orders → gateway → frontend. Antes: `python3 scripts/check_render_readiness.py`; después: `scripts/verify_render_deploy.py`. Guía: [`docs/deploy-render.md`](docs/deploy-render.md); evidencia: [`docs/render-evidence.md`](docs/render-evidence.md).

### 8.1 Entorno completo con Docker Compose (recomendado, Linux/WSL)

Levanta **frontend + gateway + catalog + orders + security + PostgreSQL** (`security_db`, `catalog_db`, `orders_db`).

```bash
# 1) Variables de entorno
cp .env.example .env

# 2) Genera llaves JWT (desarrollo) y pega JWT_PRIVATE_KEY en .env
cd Backend && npm install && npm run jwt:keys && cd ..

# 3) Levantar el entorno
docker compose up --build
```

URLs:
- Frontend: http://localhost:5173
- Gateway API: http://localhost:3000/health
- Security / JWKS: http://localhost:8000/.well-known/jwks.json
- Catalog health (interno): http://localhost:3001/health
- Orders health (interno): http://localhost:3002/health

Conexión front ↔ back: el navegador usa `VITE_API_URL` (por defecto `http://localhost:3000`, gateway). Gateway y security permiten el origen del front con `CORS_ORIGINS` (por defecto `http://localhost:5173`). Si cambias puertos/orígenes, actualiza ambas variables y reconstruye el frontend (`docker compose build frontend`).

Detener sin perder datos: `docker compose down`. No agregues `-v`: elimina el volumen de PostgreSQL.

> `docker compose down` conserva los datos. No uses `docker compose down -v` para actualizar el esquema: ese comando elimina el volumen.

En un volumen existente, el entrypoint no vuelve a ejecutar migraciones ni seeds. Antes de cambiar `catalog_db`, crea y valida un respaldo:

```bash
set -e
mkdir -p "$HOME/backups/perfumesgold"
backup="$HOME/backups/perfumesgold/catalog_db_pre_migration_$(date +%Y%m%d_%H%M%S).dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d catalog_db -Fc' > "$backup"
pg_restore --list < "$backup" >/dev/null
```

Aplica la migración de catálogo y el seed de forma controlada, sin borrar volúmenes:

```bash
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/migrations/007_catalogo_backend.sql
docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -f -' \
  < Databases/seeds/002_catalogo.sql
```

Repetir el seed es seguro: usa `ON CONFLICT DO NOTHING`. Verifica productos, marcas y categorías con `curl --fail` contra `http://localhost:3000/api/v1/products`, `/brands` y `/categories`. La guía detallada de respaldo, migración y conteos está en [`docs/docker-runbook.md`](docs/docker-runbook.md).

### 8.2 Frontend

```bash
cd Frontend
cp .env.example .env   # VITE_API_URL=http://localhost:3000 (gateway)
npm install
npm run dev
```

Abre <http://localhost:5173>. Scripts: `dev`, `build`, `lint`, `test`, `preview`.

### 8.3 Backend

```bash
cd Backend
npm install
npm run dev:gateway   # puerto 3000
npm run dev:catalog   # puerto 3001
npm run dev:orders    # puerto 3002
```

Cada servicio expone `GET /health`. El gateway valida JWT (RS256, `iss`, `aud`, `exp`, `roles`) y reenvía `/api/v1/*` a los servicios internos.

### 8.4 Bases de datos

Scripts en [`Databases/init/`](Databases/init/) (ejecutar contra `postgres`, en orden):

```bash
psql -U postgres -f Databases/init/001_crear_bases_de_datos.sql
psql -U postgres -f Databases/init/002_security_db.sql
psql -U postgres -f Databases/init/003_catalog_db.sql
psql -U postgres -f Databases/init/004_orders_db.sql
```

Detalles: [`Databases/docs/README.md`](Databases/docs/README.md). `security_db` se migra con Alembic (ver 8.5).

### 8.5 Seguridad

```bash
cd microservices/security/security-service
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
python scripts/generate_jwt_keys.py   # genera JWT_PRIVATE_KEY (dev)
# Pega JWT_PRIVATE_KEY en .env y ajusta DATABASE_URL a tu PostgreSQL local
alembic upgrade head                   # aplica migraciones en security_db
uvicorn app.main:create_app --factory --reload --port 8000
```

Requiere `security_db` existente y `JWT_PRIVATE_KEY` válida (RS256). En Docker (compose raíz) las migraciones se ejecutan automáticamente al iniciar `security`.

Ver [`microservices/security/docs/README.md`](microservices/security/docs/README.md) y [`docs/adr/0003-jwt-rs256.md`](docs/adr/0003-jwt-rs256.md). CU-24 permite cambiar y recuperar la contraseña; la recuperación requiere SMTP configurado, usa un token de un solo uso y revoca las sesiones al completarse. `/api/v1/users/me` solo permite editar el nombre, según CU-06.

**Administrador inicial y panel admin.** Define `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 12 caracteres) antes de levantar `security` con Docker Compose o de ejecutar `python3 scripts/init_render_db.py`; el script `microservices/security/security-service/scripts/create_admin.py` crea o actualiza la cuenta con rol `admin` de forma idempotente (también acepta `ADMIN_NAME` y `ADMIN_RESET_PASSWORD=1`). El panel se abre en `/admin/login` y permite gestionar productos (incluida la foto), inventario y logs de auditoría del catálogo. La migración `Databases/migrations/008_catalog_imagen_text.sql` amplía `productos.url_imagen` a `TEXT` para aceptar imágenes optimizadas en base64.

### 8.6 Docker Compose alternativo (`Backend/docker-compose.yml`)

> **Parcial/aislado**: levanta `security-db + security + gateway + catalog + orders` (SIN frontend y SIN DBs para catalog/orders). Usa **otro contrato de variables** (`SECURITY_DB_PASSWORD`, `CATALOG_DATABASE_URL/ORDERS_DATABASE_URL` apuntando a DBs existentes, etc.). **No mezclar** con el `.env` de la raíz.

```bash
cp Backend/.env.example Backend/.env
# Edita Backend/.env: JWT_PRIVATE_KEY, SECURITY_DB_PASSWORD, CATALOG_DATABASE_URL,
# ORDERS_DATABASE_URL e INTERNAL_SERVICE_TOKEN

docker compose -f Backend/docker-compose.yml --env-file Backend/.env up --build
```

- Usa el `--env-file Backend/.env` para evitar tomar el `.env` de la raíz por accidente.
- `security` ejecuta `alembic upgrade head` al iniciar (requiere `JWT_PRIVATE_KEY` y `SECURITY_DB_PASSWORD`).
- En Docker, `gateway`, `catalog` y `orders` validan tokens con `JWT_JWKS_URL`; `JWT_PUBLIC_KEY` queda como alternativa local.
- Para probar el proyecto completo, usa la sección 8.1 (compose raíz).

### 8.7 Automatización (n8n, solo local / aislado)

La automatización vive en [`microservices/automation/`](microservices/automation/). **No forma parte del camino crítico** y está aislada del compose principal.

```bash
cd infra/n8n
cp .env.example .env
# Edita .env: N8N_BASIC_AUTH_* y credenciales DB read-only (si aplica)
docker compose up -d
docker compose ps
```

- UI local (solo debug): descomenta `127.0.0.1:5678:5678` en `infra/n8n/docker-compose.yml` (nunca público).
- Reportes por DB (A-03/A-04/A-05): requieren rol read-only `automation_reader` (SELECT solo sobre vistas `v_automation_*`). Aplica `Databases/migrations/automation/001_*.sql` y `002_*.sql` con usuario DBA y reemplaza la contraseña placeholder. Sin acceso a `security_db`, sin PII.
- Credenciales: usa plantillas (`.env.example`), una por entorno; nunca commitear `.env` reales.
- Conexión al stack raíz: opt-in por red externa `perfumesgold_app` (comentada en el compose).

Guías: [`infra/n8n/README.md`](infra/n8n/README.md), [`docs/automation.md`](docs/automation.md), [`microservices/automation/docs/README.md`](microservices/automation/docs/README.md).

---

## 9. Flujos principales

### 9.1 Registro e inicio de sesión

1. El usuario envía sus credenciales al gateway.
2. El gateway las reenvía al servicio de seguridad.
3. FastAPI valida los datos y emite los tokens.
4. El frontend guarda la sesión y la renueva con el refresh token.
5. Los demás servicios validan el token antes de responder.

### 9.2 Catálogo

1. El frontend consulta los productos con filtros.
2. El gateway envía la petición al servicio de catálogo.
3. El servicio devuelve productos, presentaciones, precios y stock.
4. El frontend muestra el listado y el detalle.

### 9.3 Carrito por usuario

1. El carrito se asocia a la sesión del usuario autenticado.
2. El usuario agrega, actualiza o elimina productos.
3. La persistencia es híbrida: carrito local para invitados y carrito en el backend para usuarios autenticados ([ADR-0007](docs/adr/0007-carrito-hibrido.md)).
4. Al iniciar sesión, el usuario debe encontrar su carrito y no el de otra persona.

### 9.4 Dirección de envío y checkout simulado

1. El usuario registra una dirección en su perfil.
2. La dirección incluye los datos necesarios para una entrega: nombre, teléfono, departamento, ciudad, dirección y referencias.
3. Al confirmar la compra, el frontend envía los productos y la dirección seleccionada.
4. El servicio de pedidos revalida precio y stock contra el catálogo.
5. Se crea el pedido con una copia de los datos de la dirección.
6. El pago se marca como simulado; no se llama a ninguna pasarela real.
7. El usuario ve la confirmación y el pedido en su historial.

### 9.5 Administración

1. El administrador inicia sesión con rol `admin`.
2. Accede al panel protegido.
3. Gestiona productos y consulta pedidos.
4. Cada acción administrativa queda registrada para auditoría.

---

## 10. Seguridad

La seguridad se aplica desde el diseño, no al final.

### Controles mínimos

- Contraseñas con Argon2 o bcrypt.
- Tokens JWT de corta duración y refresh token.
- Roles y permisos verificados en el servidor, nunca solo en la interfaz.
- Un usuario solo puede ver sus propios pedidos y direcciones.
- Validación de datos con Zod o Pydantic.
- Consultas parametrizadas u ORM; nunca SQL concatenado.
- CORS con lista de orígenes permitidos.
- Límite de intentos en login, registro y checkout.
- Cabeceras de seguridad y HTTPS.
- Secretos fuera del repositorio; solo se versiona `.env.example`.
- PostgreSQL y los servicios internos sin exposición pública.
- Contenedores ejecutados con un usuario sin privilegios.
- Logs sin datos personales sensibles.
- Auditoría de acciones administrativas.

### Prueba de hacking ético

El profesor realizará pruebas básicas sobre la versión desplegada. El equipo debe preparar y documentar:

- Pruebas de autenticación y autorización.
- Pruebas de IDOR en pedidos y rutas de administración.
- Pruebas de inyección SQL y XSS.
- Revisión de CORS, rate limit y secretos expuestos.
- Escaneo básico con OWASP ZAP.
- Resultados y correcciones en [`docs/security.md`](docs/security.md).

---

## 11. Reglas y alcance del proyecto

### Reglas del equipo

| Regla | Detalle |
|---|---|
| Tipo de proyecto | Simulador académico, no producto comercial real |
| Equipo | 4 personas |
| Duración | 3 semanas |
| Metodología | Scrum/Kanban con tablero en GitHub Projects |
| Arquitectura obligatoria | Microservicios |
| Despliegue | Docker; Kubernetes se evaluará después |
| Documentación | Se actualiza junto con cada cambio |
| Código de aplicación | Requiere autorización explícita del líder del proyecto |

### Incluido en la beta

- Catálogo con aproximadamente 25 a 30 productos simulados.
- Presentaciones de 30 ml, 50 ml y 100 ml.
- Búsqueda y filtros.
- Registro, login, cierre de sesión y roles.
- Carrito funcional por usuario.
- Direcciones de envío.
- Checkout simulado y creación de pedidos.
- Historial de pedidos.
- Panel administrativo básico.
- Página de mayoristas con "Próximamente".
- Diseño responsive.
- Documentación por componente.
- Despliegue en un proveedor por definir.

### Fuera de alcance por ahora

- Pasarelas de pago reales.
- Facturación electrónica DIAN.
- Integración con transportadoras o cálculo real de envíos.
- Aplicación móvil nativa.
- Flujo B2B completo.
- Inventario multibodega.
- Reseñas, wishlist y fidelización.
- Analítica avanzada, marketing y SEO.
- Automatización operativa con n8n y utilidades C++: se implementará después de la beta; se documenta para no improvisar.
- Asesoría legal o gestión de marcas.

> **Nota legal y ética:** no se deben usar imágenes, logotipos ni recursos con derechos de autor sin autorización. El catálogo es una simulación académica.

---

## 12. Cómo colaborar

### Ramas

Se trabaja con ramas cortas:

- `feat/` para una funcionalidad nueva.
- `fix/` para corregir un error.
- `docs/` para documentación.
- `chore/` para tareas de mantenimiento.

### Commits

Se usan **Conventional Commits**, por ejemplo:

```text
feat(catalog): agregar filtro por marca
fix(auth): corregir expiración del token
docs(readme): explicar la estructura del monorepo
```

### Pull requests

- Toda rama se integra mediante un pull request.
- Otra persona debe revisar el cambio.
- La integración continua debe estar en verde.
- La documentación del componente debe actualizarse en el mismo pull request.
- No se suben contraseñas, tokens ni archivos `.env` reales.

### Buenas prácticas

- Una tarea por rama y por pull request.
- Mensajes y nombres claros.
- Código y variables en inglés; documentación y comentarios en español.
- Fechas en formato ISO 8601 y zona horaria UTC.
- IDs con formato UUID.
- No duplicar lógica entre servicios.
- No crear dependencias innecesarias.

---

## 13. Documentación

El punto de entrada a la documentación global es [`docs/README.md`](docs/README.md).

### Documentación por componente

| Componente | Ruta |
|---|---|
| Frontend | [`Frontend/docs/README.md`](Frontend/docs/README.md) |
| Backend | [Bitácora del backend](Backend/docs/Bitacora.alex.md) |
| Bases de datos | [`Databases/docs/README.md`](Databases/docs/README.md) |
| Seguridad | [`microservices/security/docs/README.md`](microservices/security/docs/README.md) |
| Automatización | [`microservices/automation/docs/README.md`](microservices/automation/docs/README.md) |
| Utilidades C++ | [`microservices/patch/docs/README.md`](microservices/patch/docs/README.md) |
| Móvil | [`movil/docs/README.md`](movil/docs/README.md) |

### Documentación global

El mapa completo, los estados y los pendientes viven en [`docs/README.md`](docs/README.md). Allí están el índice por áreas, las fuentes de verdad y la guía de lectura.

Documentos de entrada rápida:

- [`docs/architecture.md`](docs/architecture.md) — arquitectura, componentes y datos.
- [`docs/security.md`](docs/security.md) — amenazas y controles.
- [`docs/automation.md`](docs/automation.md) — automatización planeada.
- [`docs/getting-started.md`](docs/getting-started.md) — entorno local.
- [`docs/testing.md`](docs/testing.md) — pruebas y gates.
- [`docs/deployment.md`](docs/deployment.md) — despliegue y limitaciones.
- [`docs/beta-criteria.md`](docs/beta-criteria.md) — criterios de aceptación.
- [`docs/adr/README.md`](docs/adr/README.md) — decisiones de arquitectura.

### Reglas de documentación

- Cada componente explica su propósito, stack, ejecución, endpoints, variables de entorno y estado.
- Todo cambio de comportamiento actualiza el README correspondiente.
- Las decisiones importantes se registran como ADR.
- Los contratos OpenAPI son la fuente de verdad de la API.

---

## 14. Cronograma

| Semana | Objetivo | Entregable |
|---|---|---|
| Semana 1 | Fundaciones y flujo mínimo | Repositorio, Docker, CI, autenticación, catálogo de lectura, SPA base y despliegue inicial |
| Semana 2 | Tienda funcional | Catálogo completo, carrito, direcciones, checkout simulado, historial, panel admin y datos de prueba |
| Semana 3 | Seguridad y cierre | Endurecimiento, pruebas, página de mayoristas, documentación, despliegue final y demo |

### Avance al día

- [x] Repositorio monorepo con estructura por servicio.
- [x] Casos de uso redactados (25) y priorizados.
- [x] Diagramas de arquitectura y flujos (8).
- [x] Esquemas SQL de las tres bases de datos + seed de roles + diagramas ER.
- [x] Landing page funcional del frontend.
- [x] Backend funcional en `Alex_Backend_development` (rutas de catálogo, carrito, direcciones y pedidos; 77 pruebas en verde).
- [x] `security_db` con modelo, migración y PostgreSQL en Docker Compose.
- [x] Endpoints de seguridad (registro, login, refresh, logout y perfil).
- [x] Entorno Docker Compose del backend.
- [ ] CI.
- [ ] Contratos OpenAPI de seguridad, catálogo y pedidos.
- [ ] Catálogo con datos simulados (seed de productos).
- [ ] Despliegue.

### Criterios para considerar la beta lista

El detalle verificable, la evidencia y el guion de demo están en [`docs/beta-criteria.md`](docs/beta-criteria.md); el cierre del despliegue Render (requisito 8 / I-01) se registra en [`docs/render-evidence.md`](docs/render-evidence.md). Aquí queda el resumen.

- [ ] Desplegada en una URL pública con HTTPS.
- [ ] Catálogo con datos simulados, búsqueda y filtros.
- [ ] Detalle de producto con presentaciones, precio y stock.
- [ ] Registro, inicio y cierre de sesión funcionales.
- [ ] Carrito funcional y asociado al usuario.
- [ ] Direcciones de envío registradas y asociadas al pedido.
- [ ] Checkout simulado con confirmación.
- [ ] Historial de pedidos por usuario.
- [ ] Panel administrativo protegido.
- [ ] Página de mayoristas con "Próximamente".
- [ ] Interfaz responsive con estados de carga y error.
- [ ] Controles de seguridad aplicados.
- [ ] `docker-compose` levanta el entorno local.
- [ ] Documentación actualizada.
- [ ] Guion de demo preparado.

---

## 15. Glosario para principiantes

| Término | Significado sencillo |
|---|---|
| API | Medio por el que dos programas se comunican |
| Backend | Parte del sistema que no ve el usuario; procesa datos y reglas |
| Frontend | Parte visible de la aplicación en el navegador |
| Gateway | Puerta de entrada que recibe las peticiones y las reparte |
| Microservicio | Programa pequeño con una responsabilidad específica |
| Monorepo | Un solo repositorio con varios proyectos relacionados |
| Base de datos | Lugar donde se guarda y organiza la información |
| Endpoint | Dirección de la API que realiza una acción concreta |
| JWT | Token firmado que identifica a un usuario |
| RBAC | Permisos según el rol del usuario |
| IDOR | Fallo de seguridad que permite ver datos de otro usuario |
| Seed | Datos iniciales de demostración |
| Snapshot | Copia de datos en un momento específico |
| ADR | Documento que explica una decisión de arquitectura |
| Docker | Herramienta para ejecutar el proyecto en contenedores |
| Contenedor | Entorno aislado con todo lo necesario para ejecutar un programa |
| `.gitkeep` | Archivo vacío para que Git conserve una carpeta vacía |
| DoR / DoD | Criterios para empezar y terminar una tarea |
| Walking skeleton | Versión mínima que ya funciona de punta a punta |
| COP | Peso colombiano |
| DIAN | Autoridad tributaria colombiana; la facturación está fuera de alcance |

---

## 16. Instrucciones para asistentes de IA

Si eres una IA que colabora en este repositorio:

1. **No generes código de aplicación sin autorización explícita.** La fase actual combina planeación con los primeros entregables (landing page, esquemas SQL, documentación).
2. **No propongas un monolito.** Los microservicios son un requisito académico.
3. **Respeta el stack:** Vite + React + TypeScript + Tailwind; Node.js + Fastify + TypeScript + Prisma; Python + FastAPI; PostgreSQL; Docker.
4. **No agregues** Kafka, service mesh, Next.js, pasarelas de pago reales, DIAN, app móvil ni Kubernetes real sin autorización.
5. **No inventes** marcas, precios, credenciales, endpoints ni decisiones de arquitectura. Si falta información, pregunta.
6. **Prioriza la beta de 3 semanas.** Propón lo mínimo que cumpla los criterios de aceptación.
7. **Documenta** cada cambio en el README del componente y, si es una decisión, en un ADR.
8. **Seguridad primero:** valida la autorización en el servidor, no expongas servicios internos y no incluyas secretos.
9. **Contratos antes que implementación:** define método, ruta, entrada, salida y errores.
10. **Indica el impacto:** al proponer un cambio, di qué archivos se afectan y qué documentación debe actualizarse.
11. **Automatización:** es de solo lectura y externa al camino crítico; no la uses para modificar pedidos, stock, roles ni datos personales. Su diseño está en `docs/automation.md`.

---

## 17. Enlaces de referencia

| Recurso | Enlace |
|---|---|
| Repositorio | <https://github.com/AgudeloAlexander623/PerfumesGOLD> |
| Tablero Kanban | Pendiente |
| Entorno desplegado | Pendiente |
| Casos de uso | [`docs/use-cases/README.md`](docs/use-cases/README.md) |
| Diagramas | [`docs/diagrams/README.md`](docs/diagrams/README.md) |
| Diagramas ER (BD) | [`Databases/docs/`](Databases/docs/) |

---

**Última actualización:** 2026-12-16 · **Versión del documento:** 0.8 — Render Opción A, scripts de despliegue/verificación y evidencia del requisito 8
