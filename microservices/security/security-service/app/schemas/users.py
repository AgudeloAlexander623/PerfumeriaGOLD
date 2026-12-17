from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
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


class UpdateProfileRequest(UserSchema):
    """Permite editar únicamente el nombre visible definido en CU-06."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="ignore",
    )

    name: str = Field(min_length=1, max_length=120)

    # Recorta espacios del nombre y rechaza valores vacíos tras normalizarlos.
    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value
