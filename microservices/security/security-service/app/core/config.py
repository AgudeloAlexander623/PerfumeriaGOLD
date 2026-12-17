from datetime import datetime
from functools import lru_cache
from typing import Literal, Self

from pydantic import EmailStr, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    """Configuración de persistencia compartida por la app y Alembic."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Base de datos propia del servicio; el valor por defecto solo sirve en local.
    database_url: str = Field(
        default="postgresql+asyncpg://security:security@localhost:5432/security_db"
    )

    # Ciclo de vida de la sesión definido en ADR-0009.
    refresh_ttl_days: int = Field(default=7, ge=1, le=30)
    session_absolute_ttl_days: int = Field(default=30, ge=1, le=365)

    # Umbrales de bloqueo temporal confirmados para la beta.
    login_max_failed_attempts: int = Field(default=5, ge=1, le=20)
    login_lockout_minutes: int = Field(default=15, ge=1, le=1440)

    # Límite de intentos para cambio y recuperación de contraseña (CU-24).
    password_action_max_failed_attempts: int = Field(default=5, ge=1, le=20)
    password_action_lockout_minutes: int = Field(default=15, ge=1, le=1440)
    # Tiempo de vida del token de recuperación de contraseña de un solo uso.
    password_reset_ttl_minutes: int = Field(default=30, ge=5, le=120)
    # Servidor SMTP usado para entregar tokens de recuperación fuera de los logs.
    smtp_host: str | None = None
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_security: Literal["starttls", "ssl"] = "starttls"
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_from_email: EmailStr | None = None
    smtp_timeout_seconds: int = Field(default=10, ge=1, le=60)

    @field_validator("database_url")
    @classmethod
    def database_url_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("DATABASE_URL no puede estar vacía.")
        return value

    @model_validator(mode="after")
    def session_ttls_are_consistent(self) -> Self:
        """Evita que la sesión absoluta sea menor que la inactividad."""
        if self.session_absolute_ttl_days < self.refresh_ttl_days:
            raise ValueError(
                "SESSION_ABSOLUTE_TTL_DAYS debe ser mayor o igual que REFRESH_TTL_DAYS."
            )
        return self

    # Valida que el transporte de recuperación no tenga credenciales SMTP incompletas.
    @model_validator(mode="after")
    def smtp_credentials_are_consistent(self) -> Self:
        if bool(self.smtp_username) != bool(self.smtp_password):
            raise ValueError("SMTP_USERNAME y SMTP_PASSWORD deben configurarse juntos.")
        return self


class Settings(DatabaseSettings):
    """Variables de entorno completas del servicio de seguridad.

    Los nombres de los campos se leen en mayúsculas y sin distinguir
    mayúsculas de minúsculas: `jwt_private_key` ← `JWT_PRIVATE_KEY`.
    """

    environment: Literal["development", "test", "production"] = "development"
    host: str = "0.0.0.0"
    port: int = Field(default=8000, ge=1, le=65535)

    jwt_issuer: str = "perfumesgold-security"
    jwt_audience: str = "perfumesgold-api"
    jwt_private_key: str
    jwt_public_key: str | None = None
    jwt_key_id: str | None = None
    jwt_access_ttl_seconds: int = Field(default=900, ge=60, le=3600)

    # Rotación: la clave anterior sigue publicada durante el solape (ADR-0003).
    # jwt_previous_key_rotated_at se expresa en ISO 8601; si falta se toma el arranque.
    jwt_previous_private_key: str | None = None
    jwt_previous_public_key: str | None = None
    jwt_previous_key_id: str | None = None
    jwt_previous_key_rotated_at: datetime | None = None
    jwt_key_overlap_seconds: int = Field(default=86400, ge=60, le=604800)

    # Orígenes permitidos para validar Origin/Referer en refresh y logout.
    cors_origins: str = "http://localhost:5173"

    # Evita habilitar recuperación en producción sin un transporte SMTP configurado.
    @model_validator(mode="after")
    def production_requires_smtp(self) -> Self:
        if self.is_production and (not self.smtp_host or not self.smtp_from_email):
            raise ValueError("Producción requiere SMTP_HOST y SMTP_FROM_EMAIL.")
        return self

    @field_validator("jwt_private_key")
    @classmethod
    def private_key_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("JWT_PRIVATE_KEY no puede estar vacía.")
        return value

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def allowed_origins(self) -> frozenset[str]:
        """Normaliza los orígenes separados por comas para compararlos sin barra final."""
        return frozenset(
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        )

    @property
    def refresh_cookie_name(self) -> str:
        """Usa el prefijo __Host- solo cuando la cookie viaja por HTTPS."""
        return "__Host-ppd_refresh" if self.is_production else "ppd_refresh"

    @property
    def refresh_cookie_path(self) -> str:
        """Restringe la cookie de desarrollo solo a las rutas de autenticación."""
        return "/" if self.is_production else "/api/v1/auth"

    @property
    def refresh_cookie_secure(self) -> bool:
        """Exige Secure en producción, tal como requiere ADR-0009."""
        return self.is_production

    @property
    def refresh_cookie_max_age(self) -> int:
        """Convierte la inactividad del refresh a segundos para Set-Cookie."""
        return self.refresh_ttl_days * 86400


@lru_cache
def get_database_settings() -> DatabaseSettings:
    """Carga únicamente la configuración de base de datos que necesita Alembic."""
    return DatabaseSettings()  # type: ignore[call-arg]


@lru_cache
def get_settings() -> Settings:
    """Carga la configuración completa una sola vez por proceso."""
    return Settings()  # type: ignore[call-arg]
