from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CHAR,
    JSON,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import CITEXT, INET
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin
from app.domain.users import UserRole, UserStatus


class User(TimestampMixin, Base):
    """Cuenta de usuario; es la dueña de las sesiones de refresco."""

    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    # Nombre de usuario público opcional; se normaliza para unicidad case-insensitive.
    username: Mapped[str | None] = mapped_column(
        String(30).with_variant(CITEXT(), "postgresql"), nullable=True, unique=True
    )
    email: Mapped[str] = mapped_column(
        String(254).with_variant(CITEXT(), "postgresql"), nullable=False, unique=True
    )
    # Teléfono de contacto editable en perfil; no se usa para autenticación.
    phone_number: Mapped[str | None] = mapped_column(String(30), nullable=True)
    # URL del avatar/foto de perfil; el archivo real se gestiona fuera de este servicio.
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Direcciones de perfil en security_db (Opción A) para consulta/edición en /users/me.
    addresses: Mapped[list[dict] | None] = mapped_column(JSON, nullable=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(
        String(20), nullable=False, default=UserRole.CUSTOMER.value
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=UserStatus.ACTIVE.value,
        server_default=UserStatus.ACTIVE.value,
    )
    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Contador y bloqueo temporal por intentos fallidos de login (ADR-0011).
    failed_login_attempts: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )
    locked_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Contador y bloqueo para cambio de contraseña autenticado (máx 5 intentos).
    password_change_failed_attempts: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    password_change_locked_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Marcas de último cambio sensible para aplicar enfriamiento de 7 días.
    username_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    email_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    phone_number_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    addresses_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    sessions: Mapped[list["UserSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    password_reset_tokens: Mapped[list["PasswordResetToken"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    __table_args__ = (
        CheckConstraint("role IN ('customer', 'admin')", name="role"),
        CheckConstraint("status IN ('active', 'disabled')", name="status"),
    )


class UserSession(TimestampMixin, Base):
    """Sesión revocable identificada por el hash del refresh token opaco."""

    __tablename__ = "sessions"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    family_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    refresh_token_hash: Mapped[str] = mapped_column(
        CHAR(64), nullable=False, unique=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    absolute_expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Enlace a la sesión que sustituyó a esta; permite detectar reutilización.
    replaced_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("sessions.id", ondelete="SET NULL"),
        nullable=True,
    )
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ip: Mapped[str | None] = mapped_column(
        INET().with_variant(String(45), "sqlite"), nullable=True
    )
    last_used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user: Mapped[User] = relationship(back_populates="sessions")

    __table_args__ = (
        Index("ix_sessions_user_id", "user_id"),
        Index("ix_sessions_family_id", "family_id"),
        Index("ix_sessions_expires_at", "expires_at"),
    )


class PasswordResetToken(TimestampMixin, Base):
    """Token de recuperación de un solo uso; solo se persiste su hash (CU-24)."""

    __tablename__ = "password_reset_tokens"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    token_hash: Mapped[str] = mapped_column(CHAR(64), nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Intentos fallidos de verificación para bloquear abuso del token (máx 5).
    failed_attempts: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped[User] = relationship(back_populates="password_reset_tokens")

    __table_args__ = (Index("ix_password_reset_tokens_user_id", "user_id"),)
