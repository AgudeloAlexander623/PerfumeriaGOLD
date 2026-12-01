from typing import Annotated

from fastapi import APIRouter, Query, Request, Response

from app.api.cookies import clear_refresh_cookie, set_refresh_cookie
from app.api.csrf import validate_csrf_origin
from app.api.deps import (
    AuthServiceDep,
    LogoutClaimsDep,
    SettingsDep,
    build_client_context,
)
from app.schemas.auth import (
    AccessTokenResponse,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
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
