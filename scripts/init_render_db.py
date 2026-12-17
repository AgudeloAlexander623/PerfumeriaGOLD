#!/usr/bin/env python3
"""Inicializa la base free de Render para la Opción A (Fase 1).

Crea las bases lógicas security_db, catalog_db y orders_db sobre una sola
instancia Postgres free, aplica los esquemas/seed de catálogo y pedidos y
ejecuta las migraciones Alembic de security.

Uso:
    RENDER_DATABASE_URL='postgresql://...' scripts/init_render_db.py
    # o guardar la URL en .render-db-url (ignorado por git)
    scripts/init_render_db.py

Es idempotente: se puede repetir sin duplicar datos.
"""
from __future__ import annotations

import os
import subprocess
import sys
import urllib.parse as up
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL_FILE = ROOT / ".render-db-url"
VENV_ALEMBIC = ROOT / ".venv" / "bin" / "alembic"
SECURITY_DIR = ROOT / "microservices" / "security" / "security-service"
LOGICAL_DBS = ("security_db", "catalog_db", "orders_db")


def fail(message: str) -> "NoReturn":
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def load_url() -> str:
    url = os.environ.get("RENDER_DATABASE_URL", "").strip()
    if not url and URL_FILE.is_file():
        url = URL_FILE.read_text(encoding="utf-8").strip()
    if not url:
        fail(
            "Falta RENDER_DATABASE_URL o el archivo .render-db-url con la "
            "External Database URL de Render."
        )
    parsed = up.urlsplit(url)
    if parsed.scheme not in ("postgresql", "postgres"):
        fail("La URL debe comenzar por postgresql://")
    if not parsed.hostname or not parsed.username:
        fail("La URL no parece una cadena de conexión de Render válida.")
    return url


def sslmode() -> str:
    # Render exige SSL; se permite override solo para pruebas locales.
    return os.environ.get("RENDER_DB_SSLMODE", "require")


def with_db(url: str, database: str, *, asyncpg: bool = False) -> str:
    parsed = up.urlsplit(url)
    scheme = "postgresql+asyncpg" if asyncpg else "postgresql"
    query = dict(up.parse_qsl(parsed.query, keep_blank_values=True))
    query.pop("sslmode", None)
    query.pop("ssl", None)
    if asyncpg:
        query["ssl"] = sslmode()
    else:
        query["sslmode"] = sslmode()
    return up.urlunsplit(
        (scheme, parsed.netloc, f"/{database}", up.urlencode(query), parsed.fragment)
    )


def run(
    cmd: list[str],
    *,
    stdin: str | None = None,
    env: dict[str, str] | None = None,
    cwd: Path | None = None,
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        input=stdin,
        text=True,
        capture_output=True,
        env=env,
        cwd=cwd,
    )


def psql(url: str, sql: str) -> str:
    result = run(
        [
            "psql",
            url,
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-Atqc",
            sql,
        ]
    )
    if result.returncode != 0:
        # Nunca imprimir la URL (contiene la contraseña).
        fail(f"psql falló al ejecutar la consulta.\n{result.stderr.strip()}")
    return result.stdout.strip()


def psql_file(url: str, path: Path) -> None:
    """Aplica un .sql sin sus \\connect para fijar la base desde la URL."""
    content = "\n".join(
        line
        for line in path.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("\\connect")
    )
    result = run(
        ["psql", url, "-X", "-v", "ON_ERROR_STOP=1"],
        stdin=content,
    )
    if result.returncode != 0:
        fail(f"Error aplicando {path.relative_to(ROOT)}:\n{result.stderr.strip()}")
    print(f"  aplicado {path.relative_to(ROOT)}")


def main() -> None:
    url = load_url()

    if run(["psql", "--version"]).returncode != 0:
        fail("psql no está instalado.")

    admin_url = with_db(url, "postgres")
    print("1/6 Probando conexión con Render (SSL)...")
    identity = psql(admin_url, "SELECT current_user || ' @ ' || current_database()")
    print(f"  conexión OK: {identity}")

    print("2/6 Creando bases lógicas si no existen...")
    for db in LOGICAL_DBS:
        exists = psql(
            admin_url, f"SELECT 1 FROM pg_database WHERE datname = '{db}'"
        )
        if exists == "1":
            print(f"  {db}: ya existe")
        else:
            try:
                psql(admin_url, f'CREATE DATABASE "{db}"')
            except SystemExit:
                fail(
                    f"No se pudo crear {db}. El usuario de Render necesita permiso "
                    "CREATEDB. Si no lo tiene, usa 3 instancias de pago o crea las "
                    "bases desde el dashboard/consola de Render."
                )
            print(f"  {db}: creada")

    catalog_url = with_db(url, "catalog_db")
    orders_url = with_db(url, "orders_db")

    print("3/6 Aplicando esquemas base de catálogo y pedidos...")
    if psql(catalog_url, "SELECT to_regclass('public.marcas')") in ("",):
        psql_file(catalog_url, ROOT / "Databases" / "init" / "003_catalog_db.sql")
    else:
        print("  catalog_db: esquema base ya presente, se omite 003")
    if psql(orders_url, "SELECT to_regclass('public.direcciones')") in ("",):
        psql_file(orders_url, ROOT / "Databases" / "init" / "004_orders_db.sql")
    else:
        print("  orders_db: esquema base ya presente, se omite 004")

    print("4/6 Aplicando deltas idempotentes (006/007/008)...")
    psql_file(orders_url, ROOT / "Databases" / "migrations" / "006_orders_codigo_schema.sql")
    psql_file(catalog_url, ROOT / "Databases" / "migrations" / "007_catalogo_backend.sql")
    psql_file(catalog_url, ROOT / "Databases" / "migrations" / "008_catalog_imagen_text.sql")

    print("5/6 Cargando seed del catálogo...")
    psql_file(catalog_url, ROOT / "Databases" / "seeds" / "002_catalogo.sql")

    print("6/6 Ejecutando migraciones Alembic de security...")
    if not VENV_ALEMBIC.is_file():
        fail(f"No se encontró {VENV_ALEMBIC}; activa el .venv del proyecto.")
    env = os.environ.copy()
    env["DATABASE_URL"] = with_db(url, "security_db", asyncpg=True)
    env["PYTHONPATH"] = str(SECURITY_DIR) + os.pathsep + env.get("PYTHONPATH", "")
    result = run(
        [str(VENV_ALEMBIC), "upgrade", "head"],
        env=env,
        cwd=SECURITY_DIR,
    )
    if result.returncode != 0:
        fail(f"Alembic falló:\n{result.stderr.strip()}\n{result.stdout.strip()}")
    print("  alembic upgrade head OK")

    admin_email = os.environ.get("ADMIN_EMAIL", "").strip()
    admin_password = os.environ.get("ADMIN_PASSWORD", "")
    if admin_email and admin_password:
        print("  creando/actualizando cuenta administradora...")
        venv_python = ROOT / ".venv" / "bin" / "python"
        if not venv_python.is_file():
            venv_python = ROOT / ".venv" / "Scripts" / "python.exe"
        python_bin = str(venv_python) if venv_python.is_file() else sys.executable
        admin_env = env.copy()
        admin_env["ADMIN_EMAIL"] = admin_email
        admin_env["ADMIN_PASSWORD"] = admin_password
        if os.environ.get("ADMIN_NAME"):
            admin_env["ADMIN_NAME"] = os.environ["ADMIN_NAME"]
        if os.environ.get("ADMIN_RESET_PASSWORD"):
            admin_env["ADMIN_RESET_PASSWORD"] = os.environ["ADMIN_RESET_PASSWORD"]
        admin_result = run(
            [python_bin, str(SECURITY_DIR / "scripts" / "create_admin.py")],
            env=admin_env,
            cwd=SECURITY_DIR,
        )
        if admin_result.returncode != 0:
            fail(
                "No se pudo crear el administrador:\n"
                f"{admin_result.stderr.strip()}\n{admin_result.stdout.strip()}"
            )
        print(f"  {admin_result.stdout.strip()}")
    else:
        print("  administrador omitido (define ADMIN_EMAIL y ADMIN_PASSWORD para crearlo)")

    print("\nVerificación final:")
    products = psql(catalog_url, "SELECT count(*) FROM productos")
    stock = psql(catalog_url, "SELECT coalesce(sum(stock), 0) FROM presentaciones")
    orders_ok = psql(
        orders_url,
        "SELECT to_regclass('public.pedidos') IS NOT NULL "
        "AND to_regclass('public.idempotency_keys') IS NOT NULL "
        "AND to_regclass('public.order_status_history') IS NOT NULL",
    )
    security_url = with_db(url, "security_db")
    alembic_head = psql(
        security_url,
        "SELECT version_num FROM alembic_version LIMIT 1",
    )
    print(f"  catálogo productos={products} (esperado 30)")
    print(f"  catálogo stock total={stock} (esperado 900)")
    print(f"  orders tablas clave presentes={orders_ok} (esperado t)")
    print(f"  security alembic_version={alembic_head or '(vacío)'}")

    if products != "30" or stock != "900" or orders_ok != "t" or not alembic_head:
        fail("La verificación no coincide con lo esperado. Revisar salida anterior.")
    print("\nFase 1 completada correctamente.")


if __name__ == "__main__":
    main()
