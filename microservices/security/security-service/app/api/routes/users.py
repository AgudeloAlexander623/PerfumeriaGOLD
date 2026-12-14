from fastapi import APIRouter, Response

from app.api.deps import AccessClaimsDep, AuthServiceDep, ProfileServiceDep
from app.domain.errors import AuthError
from app.schemas.users import UpdateProfileRequest, UserPublic

router = APIRouter(prefix="/api/v1/users", tags=["Cuenta"])


# Devuelve el perfil del usuario autenticado por el claim sub del access token.
@router.get("/me", response_model=UserPublic)
async def get_my_profile(
    claims: AccessClaimsDep,
    service: AuthServiceDep,
) -> UserPublic:
    user = await service.get_user(claims.subject)

    if user is None:
        raise AuthError.user_not_found()

    return UserPublic.model_validate(user)


# Actualiza el perfil propio con campos permitidos y reglas de cooldown/inmutabilidad.
@router.patch("/me", response_model=UserPublic)
async def update_my_profile(
    payload: UpdateProfileRequest,
    response: Response,
    claims: AccessClaimsDep,
    service: ProfileServiceDep,
) -> UserPublic:
    user = await service.update_profile(claims.subject, payload)
    response.headers["Cache-Control"] = "no-store"
    return UserPublic.model_validate(user)
