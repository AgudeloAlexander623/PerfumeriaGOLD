from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


# Clase de configuración: carga y valida variables de entorno del validador de automatización.
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "perfumesgold-automation-validator"
    app_env: str = Field(default="development", pattern="^(development|test|production)$")
    host: str = "0.0.0.0"
    port: int = Field(default=8010, ge=1, le=65535)
    log_level: str = Field(default="INFO")

    max_page_limit: int = Field(default=100, ge=1, le=500)
    max_date_range_days: int = Field(default=90, ge=1, le=366)
    max_inactive_days: int = Field(default=365, ge=1, le=3650)


# Función de ayuda: crea la configuración tipada desde el entorno actual.
def get_settings() -> Settings:
    return Settings()
