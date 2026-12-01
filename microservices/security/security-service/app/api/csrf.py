import logging
from urllib.parse import urlsplit

from fastapi import Request

from app.core.config import Settings
from app.domain.errors import AuthError

logger = logging.getLogger(__name__)


# Valida Origin o Referer contra CORS_ORIGINS antes de aceptar una cookie.
def validate_csrf_origin(request: Request, settings: Settings) -> None:
    origin = request.headers.get("origin")
    referer = request.headers.get("referer")
    allowed_origins = settings.allowed_origins

    if origin:
        if origin.rstrip("/") not in allowed_origins:
            raise AuthError.csrf_validation_failed()
        return

    if referer:
        parsed = urlsplit(referer)
        referer_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")

        if not parsed.scheme or not parsed.netloc or referer_origin not in allowed_origins:
            raise AuthError.csrf_validation_failed()
        return

    # En desarrollo se tolera curl sin cabeceras; en producción se rechaza.
    if settings.is_production:
        raise AuthError.csrf_validation_failed()

    logger.warning("Solicitud con cookie sin Origin/Referer en desarrollo.")
