from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
import pytest

from app.core.config import Settings
from app.core.security import AccessTokenError, JwtIssuer, normalize_pem
from tests.constants import AUDIENCE, ISSUER, SUBJECT


# Emite un token mínimo válido para las pruebas de verificación.
def issue_token(issuer: JwtIssuer) -> str:
    return issuer.issue_access_token(subject=SUBJECT, roles=["customer"])


# Convierte un token válido en claims tipados sin volver a consultar la base.
def test_verify_access_token_returns_typed_claims(settings: Settings) -> None:
    issuer = JwtIssuer.from_settings(settings)
    token = issue_token(issuer)

    claims = issuer.verify_access_token(token)

    assert claims.subject == UUID(SUBJECT)
    assert claims.roles == ("customer",)
    assert claims.token_id


# Rechaza tokens expirados antes de llegar a la ruta protegida.
def test_verify_access_token_rejects_expired_token(settings: Settings) -> None:
    issuer = JwtIssuer.from_settings(settings)
    expired = issuer.issue_access_token(
        subject=SUBJECT,
        roles=["customer"],
        issued_at=datetime.now(timezone.utc) - timedelta(hours=2),
    )

    with pytest.raises(AccessTokenError):
        issuer.verify_access_token(expired)


# Rechaza un JWT firmado correctamente pero con typ distinto de access.
def test_verify_access_token_rejects_wrong_typ(settings: Settings) -> None:
    issuer = JwtIssuer.from_settings(settings)
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": SUBJECT,
            "iss": ISSUER,
            "aud": AUDIENCE,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
            "jti": "33333333-3333-4333-8333-333333333333",
            "roles": ["customer"],
            "typ": "refresh",
        },
        normalize_pem(settings.jwt_private_key),
        algorithm="RS256",
        headers={"kid": issuer.key_id, "typ": "JWT"},
    )

    with pytest.raises(AccessTokenError):
        issuer.verify_access_token(token)


# Rechaza roles fuera del contrato aunque la firma sea válida.
def test_verify_access_token_rejects_unknown_roles(settings: Settings) -> None:
    issuer = JwtIssuer.from_settings(settings)
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": SUBJECT,
            "iss": ISSUER,
            "aud": AUDIENCE,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
            "jti": "44444444-4444-4444-8444-444444444444",
            "roles": ["superadmin"],
            "typ": "access",
        },
        normalize_pem(settings.jwt_private_key),
        algorithm="RS256",
        headers={"kid": issuer.key_id, "typ": "JWT"},
    )

    with pytest.raises(AccessTokenError):
        issuer.verify_access_token(token)


# Rechaza una audiencia distinta para que un token de otro servicio no sirva.
def test_verify_access_token_rejects_wrong_audience(settings: Settings) -> None:
    issuer = JwtIssuer.from_settings(settings)
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": SUBJECT,
            "iss": ISSUER,
            "aud": "otra-api",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
            "jti": "55555555-5555-4555-8555-555555555555",
            "roles": ["customer"],
            "typ": "access",
        },
        normalize_pem(settings.jwt_private_key),
        algorithm="RS256",
        headers={"kid": issuer.key_id, "typ": "JWT"},
    )

    with pytest.raises(AccessTokenError):
        issuer.verify_access_token(token)
