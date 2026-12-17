#!/usr/bin/env python3
"""Genera secretos y archivos de entorno para Render (Fase 3).

Qué hace:
- Crea una sola vez (y reutiliza en ejecuciones posteriores) un par de claves
  RSA 2048 para JWT (base64 de PEM PKCS8/SPKI), su `kid` y un
  INTERNAL_SERVICE_TOKEN aleatorio. Se guardan en .render-secrets/state.json.
- Escribe .render-secrets/<servicio>.env con las variables `sync: false` que
  pide render.yaml, listas para pegar en cada servicio de Render.
- Si existe `.render-db-url` (Fase 1) o se pasa --database-url, deriva las URLs
  de security_db, catalog_db y orders_db con SSL.

Uso:
    python3 scripts/generate_render_secrets.py
    python3 scripts/generate_render_secrets.py \
        --smtp-host smtp.proveedor.com --smtp-from no-reply@tudominio.com \
        --smtp-username usuario --smtp-password '...'
    python3 scripts/generate_render_secrets.py --check

Opciones útiles:
    --rotate          Regenera el par JWT y el token interno (invalida sesiones).
    --security-url    https://mi-security.onrender.com (ídem --catalog-url,
                      --orders-url, --gateway-url, --frontend-url)
    --database-url    URL externa de Render si no está en .render-db-url.

Nunca commitees .render-secrets/: contiene secretos reales.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import secrets
import sys
import urllib.parse as up
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

ROOT = Path(__file__).resolve().parent.parent
SECRETS_DIR = ROOT / ".render-secrets"
STATE_FILE = SECRETS_DIR / "state.json"
DB_URL_FILE = ROOT / ".render-db-url"

DEFAULT_URLS = {
    "security": "https://perfumes-security.onrender.com",
    "catalog": "https://perfumes-catalog.onrender.com",
    "orders": "https://perfumes-orders.onrender.com",
    "gateway": "https://perfumes-gateway.onrender.com",
    "frontend": "https://perfumes-frontend.onrender.com",
}
URL_FLAGS = {
    "security": "security_url",
    "catalog": "catalog_url",
    "orders": "orders_url",
    "gateway": "gateway_url",
    "frontend": "frontend_url",
}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PLACEHOLDER = "REEMPLAZAR"


def b64url(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def generate_secrets() -> dict[str, str]:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    public_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    numbers = private_key.public_key().public_numbers()
    jwk = {
        "kty": "RSA",
        "n": b64url(numbers.n.to_bytes((numbers.n.bit_length() + 7) // 8, "big")),
        "e": b64url(numbers.e.to_bytes((numbers.e.bit_length() + 7) // 8, "big")),
    }
    canonical = json.dumps(
        {"e": jwk["e"], "kty": jwk["kty"], "n": jwk["n"]},
        separators=(",", ":"),
        sort_keys=True,
    )
    key_id = b64url(hashlib.sha256(canonical.encode("ascii")).digest())

    return {
        "jwt_private_key": base64.b64encode(private_pem).decode("ascii"),
        "jwt_public_key": base64.b64encode(public_pem).decode("ascii"),
        "jwt_key_id": key_id,
        "internal_service_token": secrets.token_hex(32),
    }


def fail(message: str) -> "NoReturn":
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def default_state() -> dict:
    return {
        "jwt_private_key": "",
        "jwt_public_key": "",
        "jwt_key_id": "",
        "internal_service_token": "",
        "database_url": "",
        "urls": dict(DEFAULT_URLS),
        "smtp": {
            "host": "",
            "from_email": "",
            "username": "",
            "password": "",
            "port": 2525,
            "security": "starttls",
        },
    }


def load_state(*, rotate: bool) -> tuple[dict, str]:
    state = default_state()
    exists = STATE_FILE.is_file()
    if exists:
        try:
            stored = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            fail(f"No se pudo leer {STATE_FILE}: {exc}")
        for key, value in stored.items():
            if key == "urls" and isinstance(value, dict):
                state["urls"].update(value)
            elif key == "smtp" and isinstance(value, dict):
                state["smtp"].update(value)
            else:
                state[key] = value

    has_keys = all(
        state.get(key)
        for key in (
            "jwt_private_key",
            "jwt_public_key",
            "jwt_key_id",
            "internal_service_token",
        )
    )
    if rotate or not has_keys:
        fresh = generate_secrets()
        state.update(fresh)
        action = "regenerados" if rotate and exists else "generados"
    else:
        action = "reutilizados"
    return state, action


def strip_slash(url: str) -> str:
    return url.strip().rstrip("/")


def derive_database_urls(base_url: str | None) -> dict[str, str]:
    if not base_url:
        return {
            "security": (
                "postgresql+asyncpg://REEMPLAZAR_USUARIO:REEMPLAZAR_PASSWORD"
                "@REEMPLAZAR_HOST:5432/security_db?ssl=require"
            ),
            "catalog": (
                "postgresql://REEMPLAZAR_USUARIO:REEMPLAZAR_PASSWORD"
                "@REEMPLAZAR_HOST:5432/catalog_db?sslmode=require"
            ),
            "orders": (
                "postgresql://REEMPLAZAR_USUARIO:REEMPLAZAR_PASSWORD"
                "@REEMPLAZAR_HOST:5432/orders_db?sslmode=require"
            ),
        }

    parsed = up.urlsplit(base_url.strip())
    if parsed.scheme not in ("postgresql", "postgres"):
        fail("La URL de la base debe empezar por postgresql:// o postgres://")
    if not parsed.hostname or not parsed.username:
        fail("La URL de la base no parece la External Database URL de Render.")

    def build(scheme: str, database: str, query: dict[str, str]) -> str:
        return up.urlunsplit(
            (scheme, parsed.netloc, f"/{database}", up.urlencode(query), "")
        )

    base_query = dict(up.parse_qsl(parsed.query, keep_blank_values=True))
    base_query.pop("sslmode", None)
    base_query.pop("ssl", None)
    return {
        "security": build(
            "postgresql+asyncpg", "security_db", {**base_query, "ssl": "require"}
        ),
        "catalog": build(
            "postgresql", "catalog_db", {**base_query, "sslmode": "require"}
        ),
        "orders": build(
            "postgresql", "orders_db", {**base_query, "sslmode": "require"}
        ),
    }


def read_database_url(
    cli_value: str | None, state: dict, *, persist: bool
) -> tuple[str | None, str]:
    if cli_value:
        value = cli_value.strip()
        if persist:
            state["database_url"] = value
        return value, "--database-url"
    if DB_URL_FILE.is_file():
        value = DB_URL_FILE.read_text(encoding="utf-8").strip()
        if value:
            if persist:
                state["database_url"] = value
            return value, ".render-db-url"
    if state.get("database_url"):
        return state["database_url"], ".render-secrets/state.json"
    return None, "ninguna"


def build_env_files(state: dict, db_urls: dict[str, str]) -> dict[str, str]:
    urls = state["urls"]
    smtp = state["smtp"]
    jwks_url = f"{urls['security']}/.well-known/jwks.json"

    security_lines = [
        f"DATABASE_URL={db_urls['security']}",
        f"JWT_PRIVATE_KEY={state['jwt_private_key']}",
        f"JWT_PUBLIC_KEY={state['jwt_public_key']}",
        f"JWT_KEY_ID={state['jwt_key_id']}",
        f"CORS_ORIGINS={urls['frontend']}",
        f"SMTP_HOST={smtp['host']}",
        f"SMTP_FROM_EMAIL={smtp['from_email']}",
        "SMTP_PORT=2525",
        "SMTP_SECURITY=starttls",
    ]
    if smtp.get("username") or smtp.get("password"):
        security_lines += [
            f"SMTP_USERNAME={smtp.get('username', '')}",
            f"SMTP_PASSWORD={smtp.get('password', '')}",
        ]
    else:
        security_lines += [
            "# Si tu proveedor SMTP exige autenticación, define ambas (juntas):",
            "# SMTP_USERNAME=",
            "# SMTP_PASSWORD=",
        ]

    return {
        "security": "\n".join(
            [
                "# Render -> perfumes-security (variables sync: false)",
                *security_lines,
            ]
        )
        + "\n",
        "catalog": "\n".join(
            [
                "# Render -> perfumes-catalog (variables sync: false)",
                f"DATABASE_URL={db_urls['catalog']}",
                f"INTERNAL_SERVICE_TOKEN={state['internal_service_token']}",
                f"JWT_JWKS_URL={jwks_url}",
            ]
        )
        + "\n",
        "orders": "\n".join(
            [
                "# Render -> perfumes-orders (variables sync: false)",
                f"DATABASE_URL={db_urls['orders']}",
                f"INTERNAL_SERVICE_TOKEN={state['internal_service_token']}",
                f"CATALOG_SERVICE_URL={urls['catalog']}",
                f"JWT_JWKS_URL={jwks_url}",
            ]
        )
        + "\n",
        "gateway": "\n".join(
            [
                "# Render -> perfumes-gateway (variables sync: false)",
                f"CATALOG_SERVICE_URL={urls['catalog']}",
                f"ORDERS_SERVICE_URL={urls['orders']}",
                f"SECURITY_SERVICE_URL={urls['security']}",
                f"CORS_ORIGINS={urls['frontend']}",
                f"INTERNAL_SERVICE_TOKEN={state['internal_service_token']}",
                f"JWT_JWKS_URL={jwks_url}",
            ]
        )
        + "\n",
        "frontend": "\n".join(
            [
                "# Render -> perfumes-frontend (variable sync: false, build-time)",
                f"VITE_API_URL={urls['gateway']}",
            ]
        )
        + "\n",
    }


def validate(state: dict, db_urls: dict[str, str]) -> list[str]:
    issues: list[str] = []

    if any(PLACEHOLDER in url for url in db_urls.values()):
        issues.append(
            "Faltan DATABASE_URL: guarda la External Database URL de Render en "
            ".render-db-url (Fase 1) o pasa --database-url y vuelve a ejecutar."
        )
    for name, url in db_urls.items():
        if up.urlsplit(url).scheme not in ("postgresql", "postgresql+asyncpg"):
            issues.append(f"URL de base inválida para {name}.")

    for name, url in state["urls"].items():
        parsed = up.urlsplit(url)
        if parsed.scheme != "https" or not parsed.netloc or url.endswith("/"):
            issues.append(
                f"URL de {name} inválida: debe ser https://<host> sin barra final."
            )

    if not state["jwt_private_key"] or not state["jwt_public_key"]:
        issues.append("Faltan claves JWT generadas.")
    else:
        try:
            private_pem = base64.b64decode(state["jwt_private_key"])
            public_pem = base64.b64decode(state["jwt_public_key"])
            private_key = serialization.load_pem_private_key(private_pem, password=None)
            public_key = serialization.load_pem_public_key(public_pem)
            if private_key.public_key().public_numbers() != public_key.public_numbers():
                issues.append("JWT_PUBLIC_KEY no corresponde a JWT_PRIVATE_KEY.")
        except Exception:
            issues.append("Las claves JWT generadas no son PEM RSA válidas.")
    if not state["jwt_key_id"]:
        issues.append("Falta JWT_KEY_ID.")
    if len(state["internal_service_token"]) < 16:
        issues.append("INTERNAL_SERVICE_TOKEN debe tener al menos 16 caracteres.")

    smtp = state["smtp"]
    if not smtp.get("host"):
        issues.append("Falta SMTP_HOST (obligatorio en producción).")
    if not smtp.get("from_email"):
        issues.append("Falta SMTP_FROM_EMAIL (obligatorio en producción).")
    elif not EMAIL_RE.match(smtp["from_email"]):
        issues.append("SMTP_FROM_EMAIL no tiene formato de email válido.")
    if bool(smtp.get("username")) != bool(smtp.get("password")):
        issues.append("SMTP_USERNAME y SMTP_PASSWORD deben definirse juntos (o ambos vacíos).")
    if not smtp.get("username") and not smtp.get("password"):
        issues.append(
            "SMTP_USERNAME/SMTP_PASSWORD vacíos: solo es válido si tu servidor SMTP "
            "no exige autenticación (se recomienda configurarlos)."
        )
    return issues


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rotate", action="store_true", help="regenerar claves JWT y token")
    parser.add_argument("--check", action="store_true", help="validar sin escribir")
    parser.add_argument("--database-url", help="External Database URL de Render")
    for flag in URL_FLAGS.values():
        parser.add_argument(f"--{flag.replace('_', '-')}", dest=flag, help="URL pública del servicio")
    parser.add_argument("--smtp-host")
    parser.add_argument("--smtp-from", dest="smtp_from")
    parser.add_argument("--smtp-username")
    parser.add_argument("--smtp-password")
    args = parser.parse_args()

    if args.check:
        if not STATE_FILE.is_file():
            fail("No existe .render-secrets/state.json. Ejecuta primero el generador.")
        state, _ = load_state(rotate=False)
    else:
        state, action = load_state(rotate=args.rotate)

        for name, flag in URL_FLAGS.items():
            new_url = getattr(args, flag)
            if new_url:
                state["urls"][name] = strip_slash(new_url)
        smtp_updates = {
            "host": args.smtp_host,
            "from_email": args.smtp_from,
            "username": args.smtp_username,
            "password": args.smtp_password,
        }
        for key, value in smtp_updates.items():
            if value is not None:
                state["smtp"][key] = value.strip()

    base_db_url, db_source = read_database_url(
        args.database_url, state, persist=not args.check
    )
    db_urls = derive_database_urls(base_db_url)
    env_files = build_env_files(state, db_urls)
    issues = validate(state, db_urls)

    if args.check:
        mismatched: list[str] = []
        for service, content in env_files.items():
            target = SECRETS_DIR / f"{service}.env"
            if not target.is_file() or target.read_text(encoding="utf-8") != content:
                mismatched.append(service)
        if mismatched:
            issues.append(
                "Archivos .env desactualizados: " + ", ".join(sorted(mismatched))
                + ". Vuelve a ejecutar el generador."
            )
        if issues:
            print("Validación PENDIENTE:")
            for issue in issues:
                print(f" - {issue}")
            raise SystemExit(1)
        print("OK: secretos, URLs, SMTP y archivos .env de Render completos.")
        return

    SECRETS_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(SECRETS_DIR, 0o700)
    for service, content in env_files.items():
        path = SECRETS_DIR / f"{service}.env"
        path.write_text(content, encoding="utf-8")
        os.chmod(path, 0o600)
    STATE_FILE.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
    os.chmod(STATE_FILE, 0o600)

    print(f"Secretos {action} en {STATE_FILE.relative_to(ROOT)}")
    print(f"URLs de base: {'derivadas de ' + db_source if base_db_url else 'con placeholders (falta .render-db-url)'}")
    for service in env_files:
        print(f"  {SECRETS_DIR.relative_to(ROOT)}/{service}.env")
    if issues:
        print("\nQuedan pendientes:")
        for issue in issues:
            print(f" - {issue}")
        print("\nCompleta lo pendiente y ejecuta: scripts/generate_render_secrets.py --check")
    else:
        print("\nTodo listo: ejecuta scripts/generate_render_secrets.py --check para confirmar.")


if __name__ == "__main__":
    main()
