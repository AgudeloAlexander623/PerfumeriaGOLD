Guía de Instalación y Pruebas — Perfumeria GOLD

Esta guía está pensada para facilitar la prueba e instalación del proyecto en cualquier máquina, ya sea accediendo a la versión desplegada en la web, levantando los contenedores de Docker o instalando las dependencias por separado.

Parte 1: URL de la Página en Producción (Beta)

Cuando la aplicación sea lanzada y esté en funcionamiento, reemplaza los campos entre corchetes con los enlaces finales (por ejemplo, de Render):

Aplicación Web (Frontend): [URL_AQUI — ej: https://perfumes-frontend.onrender.com]

API Gateway (Backend): [URL_AQUI — ej: https://perfumes-gateway.onrender.com]

Health Check del Gateway: [URL_AQUI/health]

Health Check de Seguridad: [URL_AQUI_SECURITY/health]

Parte 2: Instalación en Local con Docker y Docker Compose (Recomendado)

Esta opción levanta todo el sistema (PostgreSQL, security, catalog, orders, gateway y frontend) sin necesidad de instalar cada lenguaje por separado en tu computadora.

Requisitos previos

Git

Docker Engine y Docker Compose v2 (en Linux o WSL2 si usas Windows)

Pasos

Clona el repositorio y entra a la carpeta:

git clone https://github.com/AgudeloAlexander623/PerfumeriaGOLD.git
cd PerfumeriaGOLD


Configura las variables de entorno:

cp .env.example .env


(Edita .env con las llaves JWT de desarrollo o credenciales locales si es necesario).

Construye y levanta los contenedores:

docker compose up --build


Para ejecutarlos en segundo plano, agrega -d:

docker compose up --build -d


Verifica que los servicios estén activos:

Frontend: http://localhost:5173

Gateway (/health): http://localhost:3000/health

Security (/health): http://localhost:8000/health

Detener los contenedores (cuando termines de probar):

docker compose down


Parte 3: Instalación Manual de Dependencias por Partes (Pruebas Específicas)

Si deseas modificar, depurar o ejecutar pruebas puntuales en un solo módulo sin usar Docker, instala las dependencias según el componente que necesites.

Requisitos previos

Node.js ≥ 22 y npm ≥ 10

Python ≥ 3.12 (con pip y venv)

PostgreSQL 16 (ejecutándose localmente si vas a probar integración con base de datos)

A) Backend (gateway, catalog, orders y paquetes compartidos)

Entra a la carpeta e instala las dependencias:

cd Backend
npm install


Copia el archivo de entorno y genera las llaves JWT de desarrollo:

cp .env.example .env
npm run jwt:keys


Comandos para probar o ejecutar por separado:

npm run dev:gateway   # API Gateway
npm run dev:catalog   # Servicio de catálogo
npm run dev:orders    # Servicio de pedidos
npm test              # Pruebas automáticas (Vitest)


B) Frontend (React + Vite)

Entra a la carpeta e instala las dependencias:

cd Frontend
npm install


(Opcional) Si vas a ejecutar pruebas End-to-End (E2E) con Playwright:

npx playwright install


Comandos para probar o ejecutar:

npm run dev           # Servidor de desarrollo
npm run lint          # Validación con ESLint
npm test              # Pruebas unitarias (Vitest)


C) Microservicio de Seguridad (security-service en Python / FastAPI)

Entra a la carpeta, crea y activa el entorno virtual:

cd microservices/security/security-service
python3 -m venv .venv
source .venv/bin/activate


(En Windows PowerShell usa: .venv\Scripts\Activate.ps1)

Instala las dependencias (incluidas las de desarrollo y pruebas):

pip install -e ".[dev]"


Configura el entorno y ejecuta las pruebas:

cp .env.example .env
pytest                # Pruebas automáticas


Para levantar el servicio (con la base de datos lista y migraciones aplicadas):

alembic upgrade head
uvicorn app.main:app --reload --port 8000
