# n8n Infra (planned/internal)

Internal deployment template for Perfumes GOLD automation (read-only flows A-01..A-05).

## Policy

- n8n is **not** on the critical path.
- No public exposure by default (no host port mapping).
- Use internal Docker network only.
- Use least-privilege credentials and read-only DB role.
- Never store real secrets in the repository.

## Files

- `docker-compose.yml`: n8n service template (internal network, no public port).
- `.env.example`: environment template.

## Local/debug note

For temporary local UI access only, uncomment the localhost bind in `docker-compose.yml`:

`127.0.0.1:5678:5678`

Do not expose n8n publicly.
