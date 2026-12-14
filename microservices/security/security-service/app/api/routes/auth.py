from typing import Annotated

from fastapi import APIRouter, Query, Request, Response

from app.api.cookies import clear_refresh_cookie, set_refresh_cookie
from app.api.csrf import validate_csrf_origin
from app.api.deps import (
    AccessClaimsDep,
    AuthServiceDep,
    LogoutClaimsDep,
    SettingsDep,
    build_client_context,
)
from app.schemas.auth import (
    AccessTokenResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.schemas.users import AuthUser, UserPublic

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


# Registra un customer activo y responde 201 sin crear sesión (CU-01).
@router.post("/register", response_model=UserPublic, status_code=201)
async def register(
    payload: RegisterRequest,
    response: Response,
    service: AuthServiceDep,
) -> UserPublic:
    user = await service.register(payload)
    response.headers["Cache-Control"] = "no-store"
    return UserPublic.model_validate(user)


# Valida credenciales, devuelve el access token y deja el refresh en cookie (CU-02).
@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    service: AuthServiceDep,
    settings: SettingsDep,
) -> LoginResponse:
    result = await service.login(payload, build_client_context(request))
    set_refresh_cookie(response, result.tokens.refresh_token, settings)
    response.headers["Cache-Control"] = "no-store"

    return LoginResponse(
        access_token=result.tokens.access_token,
        token_type="Bearer",
        expires_in=result.tokens.expires_in,
        user=AuthUser.model_validate(result.user),
    )


# Rota el refresh desde la cookie y devuelve solo un access token nuevo (CU-03).
@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(
    request: Request,
    response: Response,
    service: AuthServiceDep,
    settings: SettingsDep,
) -> AccessTokenResponse:
    refresh_token = request.cookies.get(settings.refresh_cookie_name)
    if refresh_token:
        validate_csrf_origin(request, settings)

    tokens = await service.refresh(
        refresh_token,
        build_client_context(request),
    )
    set_refresh_cookie(response, tokens.refresh_token, settings)
    response.headers["Cache-Control"] = "no-store"

    return AccessTokenResponse(
        access_token=tokens.access_token,
        token_type="Bearer",
        expires_in=tokens.expires_in,
    )


# Revoca la sesión actual o todas las del usuario y limpia la cookie (CU-04).
@router.post("/logout", status_code=204)
async def logout(
    request: Request,
    service: AuthServiceDep,
    settings: SettingsDep,
    claims: LogoutClaimsDep,
    all_sessions: Annotated[bool, Query(alias="all")] = False,
) -> Response:
    refresh_token = request.cookies.get(settings.refresh_cookie_name)
    if refresh_token:
        validate_csrf_origin(request, settings)

    await service.logout(
        refresh_token,
        all_sessions=all_sessions,
        user_id=claims.subject if claims else None,
    )

    response = Response(status_code=204)
    clear_refresh_cookie(response, settings)
    response.headers["Cache-Control"] = "no-store"
    return response


# Cambia la contraseña, revoca sesiones y limpia la cookie para exigir nuevo login.
@router.post("/password/change", status_code=204)
async def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    claims: AccessClaimsDep,
    service: AuthServiceDep,
    settings: SettingsDep,
) -> Response:
    await service.change_password(
        user_id=claims.subject,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    clear_refresh_cookie(response, settings)
    response.headers["Cache-Control"] = "no-store"
    response.status_code = 204
    return response


# Solicita recuperación de contraseña sin revelar si el correo existe (CU-24).
@router.post("/password/forgot", response_model=MessageResponse, status_code=202)
async def forgot_password(
    payload: ForgotPasswordRequest,
    response: Response,
    service: AuthServiceDep,
) -> MessageResponse:
    await service.forgot_password(str(payload.email))
    response.headers["Cache-Control"] = "no-store"
    return MessageResponse(
        message="Si el correo existe, se enviarán instrucciones de recuperación."
    )


# Restablece contraseña con token temporal de un solo uso (CU-24).
@router.post("/password/reset", response_model=MessageResponse)
async def reset_password(
    payload: ResetPasswordRequest,
    response: Response,
    service: AuthServiceDep,
    settings: SettingsDep,
) -> MessageResponse:
    await service.reset_password(token=payload.token, new_password=payload.new_password)
    clear_refresh_cookie(response, settings)
    response.headers["Cache-Control"] = "no-store"
    return MessageResponse(message="Contraseña restablecida correctamente.")
