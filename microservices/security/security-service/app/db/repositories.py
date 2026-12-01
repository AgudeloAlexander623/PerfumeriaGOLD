from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User, UserSession


class UserRepository:
    """Consultas de usuarios; el router nunca escribe SQL directamente."""

    # Recibe la sesión de la unidad de trabajo para no abrir conexiones extra.
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # Busca por correo ya normalizado para respetar la unicidad de security_db.
    async def get_by_email(self, email: str) -> User | None:
        result = await self._session.execute(select(User).where(User.email == email))
        return result.scalar_one_or_none()

    # Recupera la cuenta dueña de un token sin exponer datos sensibles.
    async def get_by_id(self, user_id: UUID) -> User | None:
        return await self._session.get(User, user_id)

    # Marca la entidad para que la unidad de trabajo la inserte al hacer commit.
    def add(self, user: User) -> None:
        self._session.add(user)


class SessionRepository:
    """Consultas de sesiones revocables y su cadena de rotación."""

    # Comparte la sesión del request para que rotación y revocación sean atómicas.
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # Busca por hash SHA-256 del refresh; for_update serializa la rotación.
    async def get_by_token_hash(
        self,
        token_hash: str,
        *,
        for_update: bool = False,
    ) -> UserSession | None:
        statement = select(UserSession).where(
            UserSession.refresh_token_hash == token_hash
        )
        if for_update:
            statement = statement.with_for_update()

        result = await self._session.execute(statement)
        return result.scalar_one_or_none()

    # Marca una sesión nueva para insertarla junto con la rotación actual.
    def add(self, user_session: UserSession) -> None:
        self._session.add(user_session)

    # Revoca todas las sesiones activas del usuario tras robo o deshabilitación.
    async def revoke_all_for_user(self, user_id: UUID, revoked_at: datetime) -> None:
        await self._session.execute(
            update(UserSession)
            .where(
                UserSession.user_id == user_id,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
