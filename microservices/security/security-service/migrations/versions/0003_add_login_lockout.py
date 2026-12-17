"""Añade el bloqueo temporal por intentos fallidos de login.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-01

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Agrega contador y fecha de bloqueo sin tocar las tablas existentes (P0)."""
    op.add_column(
        "users",
        sa.Column(
            "failed_login_attempts",
            sa.Integer(),
            server_default="0",
            nullable=False,
        ),
    )
    op.add_column(
        "users",
        sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    """Revierte solo las columnas de bloqueo, sin afectar usuarios ni sesiones (P0)."""
    op.drop_column("users", "locked_until")
    op.drop_column("users", "failed_login_attempts")
