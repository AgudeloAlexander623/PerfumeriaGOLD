from fastapi import APIRouter

from app.api.deps import AccessClaimsDep, AuthServiceDep
from app.domain.errors import AuthError
from app.schemas.users import UserPublic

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
