from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic.alias_generators import to_camel

from app.schemas.users import AuthUser


class RequestSchema(BaseModel):
    """Base de entrada: rechaza campos desconocidos y acepta alias camelCase."""

    model_config = ConfigDict(
        extra="forbid",
        alias_generator=to_camel,
        populate_by_name=True,
    )


class RegisterRequest(RequestSchema):
    """Datos de CU-01; el rol y el estado los asigna siempre el servidor."""

    name: str = Field(min_length=1, max_length=120)
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=12, max_length=128, repr=False)

    # Normaliza el nombre para impedir registros con espacios vacíos.
    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("El nombre no puede estar vacío.")
        return normalized


class LoginRequest(RequestSchema):
    """Credenciales de CU-02; la contraseña nunca se serializa en logs."""

    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128, repr=False)


class AccessTokenResponse(BaseModel):
    """Respuesta común de login y refresh; el refresh viaja solo en cookie."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    access_token: str
    token_type: Literal["Bearer"] = "Bearer"
    expires_in: int = Field(ge=1)


class LoginResponse(AccessTokenResponse):
    """Access token y datos mínimos del usuario autenticado."""

    user: AuthUser


class ChangePasswordRequest(RequestSchema):
    """Cambio de contraseña autenticado validando la contraseña actual (CU-24)."""

    current_password: str = Field(min_length=1, max_length=128, repr=False)
    new_password: str = Field(min_length=12, max_length=128, repr=False)


class ForgotPasswordRequest(RequestSchema):
    """Solicita recuperación por correo; la respuesta no revela existencia de cuenta."""

    email: EmailStr = Field(max_length=254)


class ResetPasswordRequest(RequestSchema):
    """Restablece contraseña con token temporal de un solo uso (CU-24)."""

    token: str = Field(min_length=20, max_length=512, repr=False)
    new_password: str = Field(min_length=12, max_length=128, repr=False)


class MessageResponse(BaseModel):
    """Respuesta simple para operaciones que no devuelven entidad."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    message: str
