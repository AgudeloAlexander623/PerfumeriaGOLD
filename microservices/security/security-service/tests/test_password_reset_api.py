import sqlite3
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.services.email import EmailDeliveryError
from tests.test_auth_api import DEVELOPMENT_COOKIE, STRONG_PASSWORD, database_path, login, register


class CapturingMailer:
    """Transporte falso que deja tokens de prueba en memoria, nunca en logs."""

    is_configured = True

    def __init__(self) -> None:
        self.deliveries: list[tuple[str, str, int]] = []

    # Captura el mensaje en memoria para probar el flujo sin un SMTP externo.
    def send_password_reset(self, recipient: str, token: str, ttl_minutes: int) -> None:
        self.deliveries.append((recipient, token, ttl_minutes))


# Sustituye SMTP externo por una captura aislada durante cada prueba de API.
@pytest.fixture
def password_reset_mailer(api_client: TestClient) -> Iterator[CapturingMailer]:
    mailer = CapturingMailer()
    api_client.app.state.password_reset_mailer = mailer
    yield mailer


# Solicita recuperación y obtiene el token desde el transporte falso de prueba.
def issue_reset_token(
    client: TestClient, mailer: CapturingMailer
) -> str:
    response = client.post(
        "/api/v1/auth/password/forgot",
        json={"email": "ana@example.com"},
    )
    assert response.status_code == 202
    assert mailer.deliveries[-1][0] == "ana@example.com"
    return mailer.deliveries[-1][1]


# Verifica cambio autenticado, revocación de todas las sesiones y nuevo inicio.
def test_change_password_revokes_all_refresh_sessions(api_client: TestClient) -> None:
    register(api_client)
    first_body, _ = login(api_client)
    login(api_client)

    response = api_client.post(
        "/api/v1/auth/password/change",
        headers={"Authorization": f"Bearer {first_body['accessToken']}"},
        json={
            "currentPassword": STRONG_PASSWORD,
            "newPassword": "otra frase segura 2026",
        },
    )

    assert response.status_code == 204
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["set-cookie"].startswith(f"{DEVELOPMENT_COOKIE}=")
    with sqlite3.connect(database_path(api_client)) as connection:
        rows = connection.execute(
            "SELECT revoked_at FROM sessions",
        ).fetchall()
    assert len(rows) == 2
    assert all(row[0] is not None for row in rows)

    relogin = api_client.post(
        "/api/v1/auth/login",
        json={"email": "ana@example.com", "password": "otra frase segura 2026"},
    )
    assert relogin.status_code == 200


# Rechaza reutilizar la contraseña actual antes de escribir cambios en la base.
def test_change_password_rejects_reuse(api_client: TestClient) -> None:
    register(api_client)
    body, _ = login(api_client)

    response = api_client.post(
        "/api/v1/auth/password/change",
        headers={"Authorization": f"Bearer {body['accessToken']}"},
        json={"currentPassword": STRONG_PASSWORD, "newPassword": STRONG_PASSWORD},
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "PASSWORD_REUSED"


# Verifica que intentos inválidos devuelven un 401 genérico y luego bloquean.
def test_change_password_locks_after_five_failures(api_client: TestClient) -> None:
    register(api_client)
    body, _ = login(api_client)
    headers = {"Authorization": f"Bearer {body['accessToken']}"}

    for _ in range(5):
        response = api_client.post(
            "/api/v1/auth/password/change",
            headers=headers,
            json={
                "currentPassword": "incorrecta segura 2026",
                "newPassword": "otra frase segura 2026",
            },
        )
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"

    blocked = api_client.post(
        "/api/v1/auth/password/change",
        headers=headers,
        json={
            "currentPassword": STRONG_PASSWORD,
            "newPassword": "otra frase segura 2026",
        },
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


# Verifica que un token de recuperación enviado por SMTP solo se use una vez.
def test_password_reset_token_is_single_use(
    api_client: TestClient, password_reset_mailer: CapturingMailer
) -> None:
    register(api_client)
    login(api_client)
    reset_token = issue_reset_token(api_client, password_reset_mailer)

    reused_password = api_client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "newPassword": STRONG_PASSWORD},
    )
    assert reused_password.status_code == 400
    assert reused_password.json()["error"]["code"] == "PASSWORD_REUSED"

    reset = api_client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "newPassword": "otra frase segura 2026"},
    )
    assert reset.status_code == 200

    reused = api_client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "newPassword": "una frase distinta 2026"},
    )
    assert reused.status_code == 400
    assert reused.json()["error"]["code"] == "INVALID_PASSWORD_RESET_TOKEN"
    with sqlite3.connect(database_path(api_client)) as connection:
        revoked_at = connection.execute("SELECT revoked_at FROM sessions").fetchone()[0]
    assert revoked_at is not None


# Verifica respuesta genérica cuando el correo solicitado no tiene cuenta.
def test_forgot_password_is_generic_for_unknown_email(
    api_client: TestClient, password_reset_mailer: CapturingMailer
) -> None:
    response = api_client.post(
        "/api/v1/auth/password/forgot",
        json={"email": "nadie@example.com"},
    )

    assert response.status_code == 202
    assert "instrucciones" in response.json()["message"].lower()
    assert password_reset_mailer.deliveries == []


# Verifica que fallos de tokens usados bloquean nuevos intentos de recuperación.
def test_password_reset_locks_after_five_failed_attempts(
    api_client: TestClient, password_reset_mailer: CapturingMailer
) -> None:
    register(api_client)
    reset_token = issue_reset_token(api_client, password_reset_mailer)
    api_client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "newPassword": "otra frase segura 2026"},
    )

    for _ in range(5):
        response = api_client.post(
            "/api/v1/auth/password/reset",
            json={"token": reset_token, "newPassword": "una frase distinta 2026"},
        )
        assert response.status_code in (400, 429)

    blocked = api_client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "newPassword": "una frase distinta 2026"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


# Evita revelar existencia de cuentas cuando producción no tiene SMTP configurado.
def test_forgot_password_fails_before_account_lookup_without_smtp(
    api_client: TestClient,
) -> None:
    class UnconfiguredMailer:
        is_configured = False

    api_client.app.state.password_reset_mailer = UnconfiguredMailer()

    known = api_client.post(
        "/api/v1/auth/password/forgot",
        json={"email": "ana@example.com"},
    )
    unknown = api_client.post(
        "/api/v1/auth/password/forgot",
        json={"email": "nadie@example.com"},
    )

    assert known.status_code == unknown.status_code == 503


# Invalida el token y registra el fallo SMTP sin revelar el secreto en los logs.
def test_smtp_failure_invalidates_token_without_logging_secret(
    api_client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    class FailingMailer:
        is_configured = True

        def send_password_reset(self, recipient: str, token: str, ttl_minutes: int) -> None:
            raise EmailDeliveryError("SMTP temporalmente no disponible.")

    register(api_client)
    api_client.app.state.password_reset_mailer = FailingMailer()

    with caplog.at_level("ERROR", logger="app.services.auth"):
        response = api_client.post(
            "/api/v1/auth/password/forgot",
            json={"email": "ana@example.com"},
        )

    assert response.status_code == 202
    assert "password_reset_email_delivery_failed" in caplog.text
    assert "token=" not in caplog.text
    with sqlite3.connect(database_path(api_client)) as connection:
        used_at = connection.execute(
            "SELECT used_at FROM password_reset_tokens",
        ).fetchone()[0]
    assert used_at is not None
