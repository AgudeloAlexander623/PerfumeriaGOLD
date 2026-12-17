import re
from pathlib import Path

from sqlalchemy import CheckConstraint

from app.db.base import Base
from app.db.models import User, UserSession  # noqa: F401  # Registra las tablas.

REPO_ROOT = Path(__file__).resolve().parents[4]
INIT_SQL = REPO_ROOT / "Databases/init/002_security_db.sql"
AUDIT_MIGRATION = (
    REPO_ROOT
    / "microservices/security/security-service/migrations/versions/0002_create_audit_log.py"
)
LOCKOUT_MIGRATION = (
    REPO_ROOT
    / "microservices/security/security-service/migrations/versions/0003_add_login_lockout.py"
)
MIGRATIONS_DIR = REPO_ROOT / "microservices/security/security-service/migrations/versions"


def test_identity_metadata_has_single_schema() -> None:
    """Verifica que el metadata incluya tablas de identidad y gestión de contraseña."""
    assert {"users", "sessions", "password_reset_tokens"} <= set(
        Base.metadata.tables
    )


def test_role_check_constraint_uses_contract_values() -> None:
    """Confirma que el CHECK usa customer/admin y no cliente/manager (P1)."""
    checks = [
        constraint
        for constraint in User.__table__.constraints
        if isinstance(constraint, CheckConstraint)
    ]
    role_checks = [check for check in checks if "role" in str(check.sqltext)]

    assert role_checks, "Falta el CHECK de roles en users."
    assert all("customer" in str(check.sqltext) for check in role_checks)
    assert all("admin" in str(check.sqltext) for check in role_checks)
    assert all("cliente" not in str(check.sqltext) for check in role_checks)
    assert all("manager" not in str(check.sqltext) for check in role_checks)


def test_legacy_sql_is_commented_out() -> None:
    """Chequea que el init SQL ya no cree tablas de identidad duplicadas (P1)."""
    source = INIT_SQL.read_text(encoding="utf-8")
    active_creates = [
        line.strip()
        for line in source.splitlines()
        if line.strip().startswith("CREATE TABLE")
    ]

    assert active_creates == []
    assert "-- CREATE TABLE usuarios" in source
    assert "-- CREATE TABLE roles" in source
    assert "-- CREATE TABLE usuario_roles" in source
    assert "-- CREATE TABLE tokens_refresco" in source


def test_audit_migration_is_chained() -> None:
    """Asegura que la auditoría unificada siga a la migración de identidad (P1)."""
    source = AUDIT_MIGRATION.read_text(encoding="utf-8")

    assert 'revision = "0002"' in source
    assert 'down_revision = "0001"' in source
    assert '["users.id"]' in source


def test_login_lockout_migration_is_chained() -> None:
    """Confirma que el bloqueo temporal amplía users sin reemplazar el esquema."""
    source = LOCKOUT_MIGRATION.read_text(encoding="utf-8")

    assert 'revision = "0003"' in source
    assert 'down_revision = "0002"' in source
    assert '"failed_login_attempts"' in source
    assert '"locked_until"' in source


def _revision_graph() -> dict[str, str | None]:
    graph: dict[str, str | None] = {}
    for path in sorted(MIGRATIONS_DIR.glob("*.py")):
        source = path.read_text(encoding="utf-8")
        revision = re.search(r'^revision[^=]*=\s*"([^"]+)"', source, re.M)
        down_revision = re.search(r'^down_revision[^=]*=\s*"([^"]+)"', source, re.M)
        assert revision, f"Sin revision en {path.name}"
        graph[revision.group(1)] = down_revision.group(1) if down_revision else None
    return graph


def test_revision_ids_fit_alembic_version_column() -> None:
    assert all(len(revision) <= 32 for revision in _revision_graph())


def test_migrations_have_single_head() -> None:
    graph = _revision_graph()
    parents = {parent for parent in graph.values() if parent}
    assert len(set(graph) - parents) == 1
