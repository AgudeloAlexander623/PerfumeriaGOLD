"""Crea la auditoría unificada sobre users.id.

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-30

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Crea registros_auditoria alineado a users y sustituye al bloque SQL legado (P1)."""
    op.create_table(
        "registros_auditoria",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("usuario_id", sa.Uuid(), nullable=False),
        sa.Column("accion", sa.String(length=100), nullable=False),
        sa.Column("tipo_entidad", sa.String(length=100), nullable=False),
        sa.Column("entidad_id", sa.Uuid(), nullable=True),
        sa.Column(
            "detalles",
            postgresql.JSONB().with_variant(sa.JSON(), "sqlite"),
            nullable=True,
        ),
        sa.Column(
            "creado_en",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["usuario_id"],
            ["users.id"],
            name="fk_registros_auditoria_usuario_id_users",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_registros_auditoria"),
    )
    op.create_index(
        "ix_registros_auditoria_usuario_id",
        "registros_auditoria",
        ["usuario_id"],
        unique=False,
    )


def downgrade() -> None:
    """Revierte la auditoría unificada sin tocar users ni sessions (P1)."""
    op.drop_index(
        "ix_registros_auditoria_usuario_id",
        table_name="registros_auditoria",
    )
    op.drop_table("registros_auditoria")
