import pytest
from pydantic import ValidationError

from app.core.config import DatabaseSettings, Settings


def test_database_settings_load_without_full_service_settings() -> None:
    settings = DatabaseSettings(_env_file=None)

    assert "security_db" in settings.database_url


def test_private_key_is_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("JWT_PRIVATE_KEY", raising=False)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_production_flag() -> None:
    settings = Settings(
        _env_file=None,
        environment="production",
        jwt_private_key="clave-de-prueba",
        smtp_host="smtp.example.com",
        smtp_from_email="support@example.com",
    )

    assert settings.is_production is True


# Impide habilitar recuperación en producción sin un transporte SMTP.
def test_production_requires_smtp_configuration() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            environment="production",
            jwt_private_key="clave-de-prueba",
        )


def test_defaults_match_the_node_contract() -> None:
    settings = Settings(
        _env_file=None,
        jwt_private_key="clave-de-prueba",
    )

    assert settings.jwt_issuer == "perfumesgold-security"
    assert settings.jwt_audience == "perfumesgold-api"
    assert settings.jwt_access_ttl_seconds == 900
    assert settings.is_production is False


def test_session_defaults_match_adr_0009() -> None:
    settings = Settings(
        _env_file=None,
        jwt_private_key="clave-de-prueba",
    )

    assert settings.refresh_ttl_days == 7
    assert settings.session_absolute_ttl_days == 30
    assert settings.login_max_failed_attempts == 5
    assert settings.login_lockout_minutes == 15
    assert "security_db" in settings.database_url


def test_absolute_ttl_cannot_be_shorter_than_refresh_ttl() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            jwt_private_key="clave-de-prueba",
            refresh_ttl_days=30,
            session_absolute_ttl_days=7,
        )


# Confirma los atributos de cookie y la lista de orígenes de ADR-0009.
def test_cookie_properties_follow_the_environment() -> None:
    development = Settings(_env_file=None, jwt_private_key="clave-de-prueba")
    production = Settings(
        _env_file=None,
        environment="production",
        jwt_private_key="clave-de-prueba",
        cors_origins="https://app.example.com, https://admin.example.com/",
        smtp_host="smtp.example.com",
        smtp_from_email="support@example.com",
    )

    assert development.refresh_cookie_name == "ppd_refresh"
    assert development.refresh_cookie_path == "/api/v1/auth"
    assert development.refresh_cookie_secure is False
    assert development.refresh_cookie_max_age == 604800

    assert production.refresh_cookie_name == "__Host-ppd_refresh"
    assert production.refresh_cookie_path == "/"
    assert production.refresh_cookie_secure is True
    assert production.allowed_origins == frozenset(
        {"https://app.example.com", "https://admin.example.com"}
    )