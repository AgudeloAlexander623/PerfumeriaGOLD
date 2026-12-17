from typing import Any


class AuthError(Exception):
    """Error de autenticación con el envelope y los códigos del contrato."""

    # Construye un error de dominio con estado, código y cabeceras opcionales.
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        details: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details
        self.headers = headers or {}

    # Error de forma: tipos, longitudes o campos desconocidos.
    @classmethod
    def validation(
        cls,
        message: str = "Los datos enviados no son válidos.",
        *,
        details: list[dict[str, Any]] | None = None,
    ) -> "AuthError":
        return cls(400, "VALIDATION_ERROR", message, details=details)

    # Regla de negocio: la contraseña no cumple la política de seguridad.
    @classmethod
    def weak_password(cls, details: list[dict[str, Any]] | None = None) -> "AuthError":
        return cls(
            422,
            "WEAK_PASSWORD",
            "La contraseña no cumple la política de seguridad.",
            details=details
            or [
                {
                    "field": "password",
                    "code": "TOO_WEAK",
                    "message": "Usa una contraseña más larga y difícil de adivinar.",
                }
            ],
        )

    # Conflicto de unicidad del correo sin revelar datos internos.
    @classmethod
    def email_already_registered(cls) -> "AuthError":
        return cls(
            409,
            "EMAIL_ALREADY_REGISTERED",
            "No fue posible completar el registro.",
        )

    # Credenciales incorrectas: mismo mensaje para correo y contraseña.
    @classmethod
    def invalid_credentials(cls) -> "AuthError":
        return cls(401, "INVALID_CREDENTIALS", "Credenciales inválidas.")

    # Cuenta deshabilitada: no se revela el estado interno.
    @classmethod
    def account_disabled(cls) -> "AuthError":
        return cls(
            403,
            "ACCOUNT_DISABLED",
            "No es posible acceder con esta cuenta.",
        )

    # Refresh ausente, expirado, revocado o reutilizado.
    @classmethod
    def invalid_refresh_token(cls) -> "AuthError":
        return cls(
            401,
            "INVALID_REFRESH_TOKEN",
            "La sesión no es válida o ha expirado.",
        )

    # Origen no permitido en operaciones que viajan con cookie.
    @classmethod
    def csrf_validation_failed(cls) -> "AuthError":
        return cls(
            403,
            "CSRF_VALIDATION_FAILED",
            "La solicitud no pudo ser validada.",
        )

    # Bloqueo temporal por intentos fallidos; incluye Retry-After.
    @classmethod
    def rate_limited(cls, retry_after_seconds: int) -> "AuthError":
        return cls(
            429,
            "RATE_LIMIT_EXCEEDED",
            "Se superó el límite de intentos. Intenta más tarde.",
            headers={"Retry-After": str(max(1, retry_after_seconds))},
        )

    # Token Bearer ausente, inválido o expirado.
    @classmethod
    def unauthorized(
        cls,
        message: str = "Credenciales inválidas.",
    ) -> "AuthError":
        return cls(
            401,
            "INVALID_CREDENTIALS",
            message,
            headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
        )

    # Token válido pero el usuario ya no existe.
    @classmethod
    def user_not_found(cls) -> "AuthError":
        return cls(
            404,
            "USER_NOT_FOUND",
            "El recurso solicitado no existe.",
        )

    # Contraseña actual incorrecta al intentar cambiarla (CU-24).
    @classmethod
    def invalid_current_password(cls) -> "AuthError":
        return cls(
            401,
            "INVALID_CREDENTIALS",
            "Credenciales inválidas.",
        )

    # Rechaza reutilizar la contraseña actual durante el cambio solicitado.
    @classmethod
    def password_reused(cls) -> "AuthError":
        return cls(
            400,
            "PASSWORD_REUSED",
            "La nueva contraseña debe ser diferente de la actual.",
        )

    # Token de recuperación inválido, vencido, usado o bloqueado (CU-24).
    @classmethod
    def invalid_password_reset_token(cls) -> "AuthError":
        return cls(
            400,
            "INVALID_PASSWORD_RESET_TOKEN",
            "El token de recuperación no es válido o ha expirado.",
        )


    # El correo requerido para recuperar la contraseña no está configurado.
    @classmethod
    def email_delivery_unavailable(cls) -> "AuthError":
        return cls(
            503,
            "EMAIL_DELIVERY_UNAVAILABLE",
            "El servicio de recuperación no está disponible temporalmente.",
        )
