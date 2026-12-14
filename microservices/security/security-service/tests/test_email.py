from email.message import EmailMessage
from typing import Any

from app.services.email import PasswordResetMailer


class FakeSMTP:
    """Captura la entrega SMTP cifrada sin abrir una conexión externa."""

    sent_message: EmailMessage | None = None
    tls_started = False

    def __init__(self, host: str, port: int, timeout: int) -> None:
        self.host = host
        self.port = port
        self.timeout = timeout

    # Permite usar el cliente falso como administrador de contexto SMTP.
    def __enter__(self) -> "FakeSMTP":
        return self

    def __exit__(self, *args: Any) -> None:
        return None

    # Simula el saludo previo requerido por STARTTLS.
    def ehlo(self) -> None:
        return None

    # Marca que la conexión se eleva a TLS antes de enviar el token.
    def starttls(self, *, context: Any) -> None:
        type(self).tls_started = True

    # Captura el mensaje resultante para validar destinatario y token.
    def send_message(self, message: EmailMessage) -> None:
        type(self).sent_message = message


# Asegura que la recuperación entrega el token por SMTP cifrado, nunca por logs.
def test_password_reset_mailer_sends_token_over_starttls(
    api_settings, monkeypatch
) -> None:
    FakeSMTP.sent_message = None
    FakeSMTP.tls_started = False
    monkeypatch.setattr("app.services.email.smtplib.SMTP", FakeSMTP)
    mailer = PasswordResetMailer(api_settings)

    mailer.send_password_reset("ana@example.com", "single-use-token", 30)

    assert FakeSMTP.tls_started
    assert FakeSMTP.sent_message is not None
    assert FakeSMTP.sent_message["To"] == "ana@example.com"
    assert "single-use-token" in FakeSMTP.sent_message.get_content()
