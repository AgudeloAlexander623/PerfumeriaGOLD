from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.repositories import UserRepository
from app.domain.errors import AuthError
from app.domain.users import UserStatus
from app.schemas.users import UpdateProfileRequest


class ProfileService:
    """Actualiza solo el nombre del usuario autenticado según el alcance de CU-06."""

    # Comparte la sesión de la petición para actualizar el usuario autenticado.
    def __init__(self, *, session: AsyncSession) -> None:
        self._session = session
        self._users = UserRepository(session)

    # Obtiene perfil o falla con 404 si el usuario autenticado ya no existe.
    async def get_profile(self, user_id: UUID) -> User:
        user = await self._users.get_by_id(user_id)
        if user is None:
            raise AuthError.user_not_found()
        return user

    # Persiste el nombre permitido sin aceptar cambios de identidad ni permisos.
    async def update_profile(self, user_id: UUID, payload: UpdateProfileRequest) -> User:
        user = await self.get_profile(user_id)
        if user.status != UserStatus.ACTIVE.value:
            raise AuthError.account_disabled()

        user.name = payload.name
        await self._session.commit()
        await self._session.refresh(user)
        return user
