# n8n Infra (automatización, aislado)

Plantilla local/interna para n8n (flujos A-01..A-05 de **solo lectura**). No forma parte del camino crítico: la tienda debe funcionar aunque n8n esté apagado.

## Política

- **Aislado por defecto**: sin puertos publicados y en red propia (`perfumesgold_automation_internal`).
- **Sin exposición pública**. UI solo para debug local vía bind `127.0.0.1`.
- **Mínimo privilegio**: credenciales separadas por entorno y DB con rol `SELECT` sobre vistas agregadas (sin acceso a `security_db`, sin PII).
- **Sin secretos en el repo**: solo `.env.example`.

## Archivos

- `docker-compose.yml` — servicio n8n (sin puerto público, healthcheck, volumen).
- `.env.example` — plantilla de variables (n8n, endpoints, credencial DB read-only).

## Uso local (paso a paso)

1. Preparar variables:
   ```bash
   cd infra/n8n
   cp .env.example .env
   # Edita .env: N8N_BASIC_AUTH_USER/PASSWORD y credenciales DB read-only
   ```
2. (Si usarás reportes A-03/A-04/A-05 por DB) aplicar SQL de solo lectura en las DBs **ya creadas** (con usuario DBA), reemplazando la contraseña del usuario técnico:
   - `Databases/migrations/automation/001_catalog_automation_readonly.sql`
   - `Databases/migrations/automation/002_orders_automation_readonly.sql`
3. Levantar n8n:
   ```bash
   docker compose up -d
   docker compose ps
   ```
4. (Solo debug local) descomenta en `docker-compose.yml`:
   ```yaml
   ports:
     - "127.0.0.1:5678:5678"
   ```
   Luego abre `http://localhost:5678`. **Nunca** publiques el puerto.
5. (Opt-in) Para que n8n alcance `db/gateway` del stack raíz en la misma máquina, descomenta la red externa `app` (`perfumesgold_app`) en `docker-compose.yml` y levanta primero el stack raíz.

## Verificación

```bash
docker compose exec n8n wget -qO- http://localhost:5678/healthz
```

## Notas

- Workflows/plantillas: `microservices/automation/n8n/` (importar JSON; mantener inactivos hasta revisar credenciales/endpoints).
- La credencial DB debe usar rol `automation_readonly` (solo SELECT en vistas agregadas). No dar acceso a `security_db`.
