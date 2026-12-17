#!/usr/bin/env python3
"""Crea o actualiza la cuenta administradora inicial.

Uso:
    ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='frase segura...' \
      python scripts/create_admin.py

Variables opcionales:
    ADMIN_NAME=Administrador
    ADMIN_RESET_PASSWORD=1  (fuerza el cambio de hash con la contraseña dada)

La cuenta se crea con rol `admin` y estado `active`; reejecutar el script es
idempotente. La contraseña debe cumplir la política de seguridad (mín. 12).
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.core.config import get_database_settings  # noqa: E402
from app.domain.errors import AuthError  # noqa: E402
from app.services.admin_bootstrap import ensure_admin  # noqa: E402


def main() -> int:
    email = os.environ.get("ADMIN_EMAIL", "").strip()
    password = os.environ.get("ADMIN_PASSWORD", "")
    name = os.environ.get("ADMIN_NAME", "Administrador")
    reset_password = os.environ.get("ADMIN_RESET_PASSWORD", "").strip() == "1"

    if not email or not password:
        print(
            "ERROR: define ADMIN_EMAIL y ADMIN_PASSWORD para crear el administrador.",
            file=sys.stderr,
        )
        return 1

    try:
        settings = get_database_settings()
        user, created = asyncio.run(
            ensure_admin(
                database_url=settings.database_url,
                email=email,
                password=password,
                name=name,
                reset_password=reset_password,
            )
        )
    except AuthError as exc:
        print(f"ERROR: {exc.message}", file=sys.stderr)
        for detail in exc.details or []:
            print(f"  - {detail.get('message', '')}", file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001
        print(f"ERROR: no se pudo crear el administrador ({type(exc).__name__}).", file=sys.stderr)
        return 1

    action = "creado" if created else "actualizado"
    print(f"Administrador {action}: {user.email}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
