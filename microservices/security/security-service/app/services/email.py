import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import Settings


class EmailDeliveryError(Exception):
    """Error esperado al conectar o entregar un mensaje por SMTP."""


class PasswordResetMailer:
    """Entrega tokens de recuperación por SMTP y nunca los escribe en logs."""

    # Conserva configuración para validar el transporte antes de consultar cuentas.
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.smtp_host and self._settings.smtp_from_email)

    # Envía el token por un canal cifrado y convierte fallos SMTP en un error explícito.
    def send_password_reset(self, recipient: str, token: str, ttl_minutes: int) -> None:
        host = self._settings.smtp_host
        sender = self._settings.smtp_from_email
        if host is None or sender is None:
            raise EmailDeliveryError("SMTP no está configurado.")

        message = EmailMessage()
        message["Subject"] = "Recuperación de contraseña"
        message["From"] = str(sender)
        message["To"] = recipient
        message.set_content(
            "Se solicitó restablecer la contraseña de tu cuenta.\n\n"
            f"Usa este token de recuperación: {token}\n"
            f"El token vence en {ttl_minutes} minutos y solo puede utilizarse una vez.\n"
            "Si no solicitaste este cambio, ignora este mensaje."
        )

        try:
            if self._settings.smtp_security == "ssl":
                with smtplib.SMTP_SSL(
                    host,
                    self._settings.smtp_port,
                    timeout=self._settings.smtp_timeout_seconds,
                    context=ssl.create_default_context(),
                ) as client:
                    self._send(client, message)
                return

            with smtplib.SMTP(
                host,
                self._settings.smtp_port,
                timeout=self._settings.smtp_timeout_seconds,
            ) as client:
                client.ehlo()
                client.starttls(context=ssl.create_default_context())
                client.ehlo()
                self._send(client, message)
        except (OSError, smtplib.SMTPException) as exc:
            raise EmailDeliveryError("No se pudo entregar el correo de recuperación.") from exc

    # Autentica solo cuando se configuraron ambas credenciales SMTP.
    def _send(self, client: smtplib.SMTP, message: EmailMessage) -> None:
        if self._settings.smtp_username and self._settings.smtp_password:
            client.login(
                self._settings.smtp_username,
                self._settings.smtp_password.get_secret_value(),
            )
        client.send_message(message)
