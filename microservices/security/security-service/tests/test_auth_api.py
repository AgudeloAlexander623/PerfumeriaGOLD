import hashlib
import sqlite3
from pathlib import Path
from uuid import uuid4

import jwt
from fastapi.testclient import TestClient

from tests.constants import AUDIENCE, ISSUER

DEVELOPMENT_COOKIE = "ppd_refresh"
# Frase de prueba larga que sigue la política de longitud de ADR-0011.
STRONG_PASSWORD = "mi frase secreta larga 2026"


# Crea una cuenta válida y devuelve el cuerpo 201 para reutilizarlo en pruebas.
def register(
    client: TestClient,
    *,
    email: str = "ana@example.com",
    password: str = STRONG_PASSWORD,
    name: str = "Ana Pérez",
) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert response.status_code == 201, response.text
    return response.json()


# Inicia sesión y devuelve el cuerpo junto con el refresh de la cookie.
def login(
    client: TestClient,
    *,
    email: str = "ana@example.com",
    password: str = STRONG_PASSWORD,
) -> tuple[dict, str]:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    cookie = response.cookies.get(DEVELOPMENT_COOKIE)
    assert cookie
    return response.json(), cookie


# Valida el JWT con la clave pública del emisor y devuelve sus claims.
def decode_access_token(client: TestClient, token: str) -> dict:
    issuer = client.app.state.jwt_issuer
    return jwt.decode(
        token,
        issuer.public_key_pem,
        algorithms=["RS256"],
        audience=AUDIENCE,
        issuer=ISSUER,
    )


# Obtiene el archivo SQLite creado por la fixture para inspeccionar la base.
def database_path(client: TestClient) -> Path:
    url = client.app.state.settings.database_url
    return Path(url.removeprefix("sqlite+aiosqlite:///"))


# Cambia el estado directamente en SQLite para probar cuentas deshabilitadas.
def update_user_status(client: TestClient, email: str, status: str) -> None:
    with sqlite3.connect(database_path(client)) as connection:
        connection.execute(
            "UPDATE users SET status = ? WHERE email = ?",
            (status, email.casefold()),
        )
        connection.commit()


# Verifica que el registro devuelve el contrato público y nunca inicia sesión.
def test_register_returns_public_user_without_credentials(api_client: TestClient) -> None:
    response = api_client.post(
        "/api/v1/auth/register",
        json={
            "name": "  Ana Pérez  ",
            "email": "ANA@Example.com",
            "password": STRONG_PASSWORD,
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Ana Pérez"
    assert body["email"] == "ana@example.com"
    assert body["role"] == "customer"
    assert body["status"] == "active"
    assert body["lastLoginAt"] is None
    assert "passwordHash" not in body
    assert "password_hash" not in body
    assert response.headers["cache-control"] == "no-store"
    assert "set-cookie" not in response.headers


# Comprueba que el correo duplicado responde 409 sin revelar si la cuenta existe.
def test_register_rejects_duplicate_email_case_insensitively(
    api_client: TestClient,
) -> None:
    register(api_client)

    response = api_client.post(
        "/api/v1/auth/register",
        json={
            "name": "Otra Ana",
            "email": "ANA@example.com",
            "password": "otra frase privada y larga 2026",
        },
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


# Verifica que la lista local de contraseñas comunes se aplica en el registro.
def test_register_rejects_common_password(api_client: TestClient) -> None:
    response = api_client.post(
        "/api/v1/auth/register",
        json={
            "name": "Ana Pérez",
            "email": "ana@example.com",
            "password": "123qweasdzxc",
        },
    )

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "WEAK_PASSWORD"
    assert error["details"][0]["field"] == "password"


# Verifica que login emite JWT válido, cookie HttpOnly y ningún refresh en el cuerpo.
def test_login_returns_access_token_and_secure_refresh_cookie(
    api_client: TestClient,
) -> None:
    register(api_client)

    response = api_client.post(
        "/api/v1/auth/login",
        json={"email": "ana@example.com", "password": STRONG_PASSWORD},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["tokenType"] == "Bearer"
    assert body["expiresIn"] == 900
    assert body["user"]["email"] == "ana@example.com"
    assert "refreshToken" not in body
    assert "passwordHash" not in body
    assert response.headers["cache-control"] == "no-store"

    cookie_header = response.headers["set-cookie"]
    assert cookie_header.startswith(f"{DEVELOPMENT_COOKIE}=")
    assert "HttpOnly" in cookie_header
    assert "SameSite=lax" in cookie_header
    assert "Path=/api/v1/auth" in cookie_header
    assert "Max-Age=604800" in cookie_header
    assert "Secure" not in cookie_header

    claims = decode_access_token(api_client, body["accessToken"])
    assert claims["sub"] == body["user"]["id"]
    assert claims["roles"] == ["customer"]
    assert claims["typ"] == "access"

    refresh_token = response.cookies.get(DEVELOPMENT_COOKIE)
    assert refresh_token
    with sqlite3.connect(database_path(api_client)) as connection:
        stored_hash = connection.execute(
            "SELECT refresh_token_hash FROM sessions",
        ).fetchone()

    assert stored_hash is not None
    assert stored_hash[0] == hashlib.sha256(refresh_token.encode()).hexdigest()
    assert stored_hash[0] != refresh_token


# Devuelve el mismo 401 genérico cuando el correo no existe.
def test_login_rejects_unknown_email(api_client: TestClient) -> None:
    response = api_client.post(
        "/api/v1/auth/login",
        json={"email": "nadie@example.com", "password": STRONG_PASSWORD},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"
    assert "set-cookie" not in response.headers


# Comprueba que cinco fallos bloquean la cuenta y el siguiente intento da 429.
def test_login_locks_account_after_failed_attempts(
    api_client: TestClient,
) -> None:
    register(api_client)

    for _ in range(5):
        response = api_client.post(
            "/api/v1/auth/login",
            json={"email": "ana@example.com", "password": "incorrecta segura 2026"},
        )
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"

    blocked = api_client.post(
        "/api/v1/auth/login",
        json={"email": "ana@example.com", "password": STRONG_PASSWORD},
    )

    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    assert int(blocked.headers["retry-after"]) >= 1

    with sqlite3.connect(database_path(api_client)) as connection:
        row = connection.execute(
            "SELECT failed_login_attempts, locked_until FROM users WHERE email = ?",
            ("ana@example.com",),
        ).fetchone()

    assert row is not None
    assert row[0] == 5
    assert row[1] is not None


# Verifica que una cuenta deshabilitada no puede iniciar sesión (403).
def test_login_rejects_disabled_account(api_client: TestClient) -> None:
    register(api_client)
    update_user_status(api_client, "ana@example.com", "disabled")

    response = api_client.post(
        "/api/v1/auth/login",
        json={"email": "ana@example.com", "password": STRONG_PASSWORD},
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ACCOUNT_DISABLED"


# Rota el refresh y confirma que reutilizar el token anterior revoca toda la familia.
def test_refresh_rotates_and_reuse_revokes_all_sessions(
    api_client: TestClient,
) -> None:
    register(api_client)
    _, old_cookie = login(api_client)

    rotated = api_client.post("/api/v1/auth/refresh")

    assert rotated.status_code == 200, rotated.text
    assert "refreshToken" not in rotated.json()
    new_cookie = rotated.cookies.get(DEVELOPMENT_COOKIE)
    assert new_cookie
    assert new_cookie != old_cookie
    assert rotated.headers["cache-control"] == "no-store"

    with sqlite3.connect(database_path(api_client)) as connection:
        old_row = connection.execute(
            "SELECT family_id, revoked_at, replaced_by FROM sessions "
            "WHERE refresh_token_hash = ?",
            (hashlib.sha256(old_cookie.encode()).hexdigest(),),
        ).fetchone()
        new_row = connection.execute(
            "SELECT id, family_id, revoked_at FROM sessions "
            "WHERE refresh_token_hash = ?",
            (hashlib.sha256(new_cookie.encode()).hexdigest(),),
        ).fetchone()

    assert old_row is not None
    assert new_row is not None
    assert old_row[0] == new_row[1]
    assert old_row[1] is not None
    assert old_row[2] == new_row[0]
    assert new_row[2] is None

    api_client.cookies.clear()
    reused = api_client.post(
        "/api/v1/auth/refresh",
        headers={"cookie": f"{DEVELOPMENT_COOKIE}={old_cookie}"},
    )
    assert reused.status_code == 401
    assert reused.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"

    api_client.cookies.clear()
    revoked = api_client.post(
        "/api/v1/auth/refresh",
        headers={"cookie": f"{DEVELOPMENT_COOKIE}={new_cookie}"},
    )
    assert revoked.status_code == 401
    assert revoked.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


# Rechaza refresh sin cookie y con un Origin que no está autorizado (CSRF).
def test_refresh_rejects_missing_cookie_and_untrusted_origin(
    api_client: TestClient,
) -> None:
    api_client.cookies.clear()
    missing = api_client.post("/api/v1/auth/refresh")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"

    register(api_client)
    login(api_client)

    untrusted = api_client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://evil.example"},
    )
    assert untrusted.status_code == 403
    assert untrusted.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

    trusted = api_client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:5173"},
    )
    assert trusted.status_code == 200


# Cierra la sesión, limpia la cookie y confirma el comportamiento idempotente.
def test_logout_revokes_refresh_and_clears_cookie(api_client: TestClient) -> None:
    register(api_client)
    _, cookie = login(api_client)

    response = api_client.post("/api/v1/auth/logout")

    assert response.status_code == 204
    assert "Max-Age=0" in response.headers["set-cookie"]
    assert response.headers["cache-control"] == "no-store"

    api_client.cookies.clear()
    reused = api_client.post(
        "/api/v1/auth/refresh",
        headers={"cookie": f"{DEVELOPMENT_COOKIE}={cookie}"},
    )
    assert reused.status_code == 401
    assert reused.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"

    assert api_client.post("/api/v1/auth/logout").status_code == 204


# Exige Bearer para logout-all y revoca las dos sesiones activas del usuario.
def test_logout_all_requires_bearer_and_revokes_every_session(
    api_client: TestClient,
) -> None:
    register(api_client)
    _, first_cookie = login(api_client)
    second_body, second_cookie = login(api_client)

    without_bearer = api_client.post("/api/v1/auth/logout?all=true")
    assert without_bearer.status_code == 401

    response = api_client.post(
        "/api/v1/auth/logout?all=true",
        headers={"Authorization": f"Bearer {second_body['accessToken']}"},
    )
    assert response.status_code == 204

    for cookie in (first_cookie, second_cookie):
        api_client.cookies.clear()
        revoked = api_client.post(
            "/api/v1/auth/refresh",
            headers={"cookie": f"{DEVELOPMENT_COOKIE}={cookie}"},
        )
        assert revoked.status_code == 401


# Devuelve el perfil propio solo con un Bearer válido y sin el hash de contraseña.
def test_users_me_requires_valid_access_token(api_client: TestClient) -> None:
    register(api_client)
    login_body, _ = login(api_client)

    profile = api_client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {login_body['accessToken']}"},
    )

    assert profile.status_code == 200
    body = profile.json()
    assert body["email"] == "ana@example.com"
    assert "passwordHash" not in body
    assert "password_hash" not in body

    assert api_client.get("/api/v1/users/me").status_code == 401
    invalid = api_client.get(
        "/api/v1/users/me",
        headers={"Authorization": "Bearer token-invalido"},
    )
    assert invalid.status_code == 401
    assert invalid.json()["error"]["code"] == "INVALID_CREDENTIALS"


# Un token válido de un usuario eliminado responde 404 sin filtrar datos.
def test_users_me_returns_404_for_missing_user(api_client: TestClient) -> None:
    token = api_client.app.state.jwt_issuer.issue_access_token(
        subject=uuid4(),
        roles=["customer"],
    )

    response = api_client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "USER_NOT_FOUND"
