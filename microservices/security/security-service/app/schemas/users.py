from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pydantic.alias_generators import to_camel

from app.domain.users import UserRole, UserStatus


class UserSchema(BaseModel):
    """Base común con alias camelCase, lectura de ORM y validación de salida."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class AuthUser(UserSchema):
    """Datos mínimos que acompañan al access token en el login."""

    id: UUID
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    role: UserRole


class UserPublic(AuthUser):
    """Perfil público del usuario; nunca incluye password_hash."""

    status: UserStatus
    created_at: datetime
    updated_at: datetime
    last_login_at: datetime | None = None
