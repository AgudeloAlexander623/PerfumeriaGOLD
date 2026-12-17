"""Crea o promueve una cuenta administradora de forma idempotente."""

from __future__ import annotations

import asyncio
from uuid import uuid4

from pydantic import EmailStr, TypeAdapter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import create_database
from app.domain.passwords import PasswordService
from app.domain.users import UserRole, UserStatus

EMAIL_ADAPTER = TypeAdapter(EmailStr)


async def ensure_admin(
    *,
    database_url: str,
    email: str,
    password: str,
    name: str = "Administrador",
    reset_password: bool = False,
    session: AsyncSession | None = None,
) -> tuple[User, bool]:
    """Garantiza un admin activo; devuelve `(usuario, fue_creado)`.

    Si la cuenta ya existe solo se asegura el rol/estado y, cuando
    `reset_password=True`, se actualiza el hash con la nueva contraseña.
    """
    normalized_email = str(EMAIL_ADAPTER.validate_python(email.strip())).casefold()
    normalized_name = name.strip() or "Administrador"
    passwords = PasswordService()
    passwords.validate_policy(
        password,
        email=normalized_email,
        name=normalized_name,
    )

    async def run(active_session: AsyncSession) -> tuple[User, bool]:
        result = await active_session.execute(
            select(User).where(User.email == normalized_email)
        )
        user = result.scalar_one_or_none()
        created = user is None

        if user is None:
            password_hash = await asyncio.to_thread(
                passwords.hash_password,
                password,
            )
            user = User(
                id=uuid4(),
                name=normalized_name,
                email=normalized_email,
                password_hash=password_hash,
                role=UserRole.ADMIN.value,
                status=UserStatus.ACTIVE.value,
            )
            active_session.add(user)
        else:
            user.role = UserRole.ADMIN.value
            user.status = UserStatus.ACTIVE.value
            user.failed_login_attempts = 0
            user.locked_until = None
            password_matches = await asyncio.to_thread(
                passwords.verify,
                user.password_hash,
                password,
            )
            if reset_password or not password_matches:
                user.password_hash = await asyncio.to_thread(
                    passwords.hash_password,
                    password,
                )

        await active_session.commit()
        await active_session.refresh(user)
        return user, created

    if session is not None:
        return await run(session)

    database = create_database(database_url)
    try:
        async with database.sessions() as new_session:
            return await run(new_session)
    finally:
        await database.engine.dispose()
