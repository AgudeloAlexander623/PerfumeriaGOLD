# Guía de Instalación y Despliegue — Perfumes GOLD

Esta guía está pensada para facilitar el acceso, la ejecución y las pruebas del proyecto en cualquier máquina (Linux, WSL2 o entornos compatibles). Está dividida en tres partes: acceso en producción, levantamiento rápido con Docker y ejecución manual por módulos.

---

## 1. Aplicación en Producción (URLs públicas)

Cuando el despliegue en la nube esté activo en Render, reemplaza los marcadores de posición por las URLs definitivas con HTTPS:

| Servicio | URL en Producción | Estado / Notas |
|---|---|---|
| **Frontend (Web)** | `https://<tu-frontend>.onrender.com` | Interfaz principal de la tienda |
| **API Gateway** | `https://<tu-gateway>.onrender.com` | Punto de entrada a la API |
| **Healthcheck Gateway** | `https://<tu-gateway>.onrender.com/health` | Verificación de estado del gateway |
| **Servicio de Seguridad** | `https://<tu-security>.onrender.com/health` | Verificación de estado y JWKS (`/.well-known/jwks.json`) |

> **Nota:** En el plan gratuito de Render los servicios pueden tardar unos segundos en despertar tras un periodo de inactividad.

---

## 2. Instalación Local con Docker y Docker Compose (Recomendado)

Esta opción levanta el entorno completo (`db` PostgreSQL con las bases `security_db`, `catalog_db` y `orders_db`, `security`, `catalog`, `orders`, `gateway` y `frontend`) sin instalar dependencias de Node, Python o PostgreSQL directamente en el sistema.

### Requisitos previos
- **Docker Engine** y **Docker Compose v2** (`docker compose version`).
- **Node.js ≥ 22** (solo necesario para generar las llaves JWT de desarrollo).
- Puertos libres en el host: `5173` (frontend), `3000` (gateway) y `8000` (security).

### Pasos
1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/AgudeloAlexander623/PerfumeriaGOLD.git](https://github.com/AgudeloAlexander623/PerfumeriaGOLD.git)
   cd PerfumeriaGOLD