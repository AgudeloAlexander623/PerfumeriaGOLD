# Automation Validator

Read-only FastAPI service that validates automation query payloads before n8n or internal tools call project APIs.

## Scope

- Validates payloads for flows `A-01` to `A-05`.
- Enforces request shape, limits, and safe date/range constraints.
- Does not execute business logic, does not write data, and does not access databases.

## Endpoints

- `GET /api/v1/automation/validate/health`
- `POST /api/v1/automation/validate/health-check` (A-01)
- `POST /api/v1/automation/validate/low-stock` (A-02)
- `POST /api/v1/automation/validate/orders-summary` (A-03)
- `POST /api/v1/automation/validate/abandoned-carts` (A-04)
- `POST /api/v1/automation/validate/catalog-quality` (A-05)

## Local run

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
uvicorn app.main:app --reload --port 8010
```
