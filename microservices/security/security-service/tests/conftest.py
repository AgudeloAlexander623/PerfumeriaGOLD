import asyncio
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import Settings
from app.db import (
    Base,
    models,  # noqa: F401  # Registra users y sessions en el metadata.
)
from app.main import create_app


# Crea el esquema en SQLite para que las pruebas de integración no usen Postgres.
def _create_schema(database_url: str) -> None:
    async def run() -> None:
        engine = create_async_engine(database_url)
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        await engine.dispose()

    asyncio.run(run())


@pytest.fixture(scope="session")
def rsa_key_pair_factory() -> Callable[[], tuple[str, str]]:
    """Fábrica de pares RSA efímeros; cada llamada simula una clave distinta."""

    def generate() -> tuple[str, str]:
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        private_pem = key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        ).decode("ascii")
        public_pem = key.public_key().public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        ).decode("ascii")
        return private_pem, public_pem

    return generate


@pytest.fixture(scope="session")
def rsa_key_pair(
    rsa_key_pair_factory: Callable[[], tuple[str, str]],
) -> tuple[str, str]:
    """Par RSA efímero para que las pruebas no dependan de secretos."""
    return rsa_key_pair_factory()


@pytest.fixture
def settings(rsa_key_pair: tuple[str, str]) -> Settings:
    private_pem, public_pem = rsa_key_pair
    return Settings(
        _env_file=None,
        environment="test",
        jwt_private_key=private_pem,
        jwt_public_key=public_pem,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.fixture
def api_settings(
    rsa_key_pair: tuple[str, str],
    tmp_path: Path,
) -> Settings:
    """Configura una base SQLite aislada para las pruebas de autenticación."""
    private_pem, public_pem = rsa_key_pair
    return Settings(
        _env_file=None,
        environment="test",
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'security.db'}",
        jwt_private_key=private_pem,
        jwt_public_key=public_pem,
        cors_origins="http://localhost:5173",
        smtp_host="smtp.test",
        smtp_from_email="support@example.com",
    )


@pytest.fixture
def api_client(api_settings: Settings) -> Iterator[TestClient]:
    """Crea el esquema SQLite y levanta la app completa para pruebas HTTP."""
    _create_schema(api_settings.database_url)

    with TestClient(create_app(api_settings)) as test_client:
        yield test_client