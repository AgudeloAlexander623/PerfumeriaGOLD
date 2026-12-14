import ipaddress
from typing import Annotated

from fastapi import Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import AccessClaims, AccessTokenError, JwtIssuer
from app.db import get_session
from app.domain.errors import AuthError
from app.domain.passwords import PasswordService
from app.services.auth import AuthService, ClientContext
from app.services.email import PasswordResetMailer
from app.services.profile import ProfileService


# Expone la configuración ya validada que vive en el estado de la aplicación.
def get_settings_from_app(request: Request) -> Settings:
    return request.app.state.settings


# Expone el emisor de tokens creado una sola vez en create_app.
def get_jwt_issuer(request: Request) -> JwtIssuer:
    return request.app.state.jwt_issuer


# Expone el servicio de contraseñas para no recrear Argon2 en cada petición.
def get_password_service(request: Request) -> PasswordService:
    return request.app.state.passwords


# Expone el transporte SMTP configurado para enviar enlaces de recuperación.
def get_password_reset_mailer(request: Request) -> PasswordResetMailer:
    return request.app.state.password_reset_mailer


# Extrae y valida el Bearer; cualquier fallo se traduce a un 401 uniforme.
async def get_access_claims(request: Request) -> AccessClaims:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")

    if scheme.casefold() != "bearer" or not token.strip():
        raise AuthError.unauthorized()

    try:
        return get_jwt_issuer(request).verify_access_token(token.strip())
    except AccessTokenError as exc:
        raise AuthError.unauthorized() from exc


# Valida el Bearer solo cuando la ruta lo necesita, sin romper el logout normal.
async def get_logout_claims(
    request: Request,
    all_sessions: Annotated[bool, Query(alias="all")] = False,
) -> AccessClaims | None:
    if not all_sessions:
        return None
    return await get_access_claims(request)


# Normaliza IP y User-Agent para persistirlos sin confiar en valores inválidos.
def build_client_context(request: Request) -> ClientContext:
    host = request.client.host if request.client else None
    ip: str | None = None

    if host:
        try:
            ip = str(ipaddress.ip_address(host))
        except ValueError:
            ip = None

    user_agent = request.headers.get("user-agent")
    if user_agent:
        user_agent = user_agent[:255]

    return ClientContext(ip=ip, user_agent=user_agent)


# Construye el servicio de autenticación con la sesión y dependencias del request.
def get_auth_service(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AuthService:
    return AuthService(
        session=session,
        settings=get_settings_from_app(request),
        issuer=get_jwt_issuer(request),
        passwords=get_password_service(request),
        password_reset_mailer=get_password_reset_mailer(request),
    )


# Construye el servicio de perfil para consultas/actualizaciones de /users/me.
def get_profile_service(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileService:
    return ProfileService(session=session)


SettingsDep = Annotated[Settings, Depends(get_settings_from_app)]
AccessClaimsDep = Annotated[AccessClaims, Depends(get_access_claims)]
LogoutClaimsDep = Annotated[AccessClaims | None, Depends(get_logout_claims)]
AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
ProfileServiceDep = Annotated[ProfileService, Depends(get_profile_service)]
