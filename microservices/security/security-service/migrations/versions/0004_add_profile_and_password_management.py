"""Agrega campos de perfil, cooldown y control de intentos para contraseña.

Revision ID: 0004_add_profile_and_password_management
Revises: 0003_add_login_lockout
Create Date: 2026-03-14 00:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004_add_profile_and_password_management"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


# Aplica cambios de perfil y contadores de seguridad para CU-24.
def upgrade() -> None:
    op.add_column("users", sa.Column("username", sa.String(length=30), nullable=True))
    op.add_column("users", sa.Column("phone_number", sa.String(length=30), nullable=True))
    op.add_column("users", sa.Column("avatar_url", sa.String(length=500), nullable=True))
    op.add_column("users", sa.Column("addresses", sa.JSON(), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "password_change_failed_attempts",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.add_column(
        "users",
        sa.Column("password_change_locked_until", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column("users", sa.Column("username_changed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("email_changed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("phone_number_changed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("addresses_changed_at", sa.DateTime(timezone=True), nullable=True))
    op.create_unique_constraint("uq_users_username", "users", ["username"])


# Revierte campos de perfil y control de intentos de contraseña.
def downgrade() -> None:
    op.drop_constraint("uq_users_username", "users", type_="unique")
    op.drop_column("users", "addresses_changed_at")
    op.drop_column("users", "phone_number_changed_at")
    op.drop_column("users", "email_changed_at")
    op.drop_column("users", "username_changed_at")
    op.drop_column("users", "password_change_locked_until")
    op.drop_column("users", "password_change_failed_attempts")
    op.drop_column("users", "addresses")
    op.drop_column("users", "avatar_url")
    op.drop_column("users", "phone_number")
    op.drop_column("users", "username")
