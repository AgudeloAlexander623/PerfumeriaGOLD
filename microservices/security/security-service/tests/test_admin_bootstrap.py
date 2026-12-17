from __future__ import annotations

import asyncio
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.models import User
from app.services.admin_bootstrap import ensure_admin

ADMIN_EMAIL = "admin@perfumesgold.test"
ADMIN_PASSWORD = "Frase administrativa larga 2026"


def _database_url(tmp_path: Path) -> str:
    return f"sqlite+aiosqlite:///{tmp_path / 'admin.db'}"


def _create_tables(url: str) -> None:
    from app.db import Base, models  # noqa: F401

    async def run() -> None:
        engine = create_async_engine(url)
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        await engine.dispose()

    asyncio.run(run())


def _load_users(url: str) -> list[User]:
    async def run() -> list[User]:
        engine = create_async_engine(url)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with sessions() as session:
                result = await session.execute(select(User))
                return list(result.scalars().all())
        finally:
            await engine.dispose()

    return asyncio.run(run())


def test_ensure_admin_creates_admin_and_is_idempotent(tmp_path: Path) -> None:
    url = _database_url(tmp_path)
    _create_tables(url)

    user, created = asyncio.run(
        ensure_admin(database_url=url, email=ADMIN_EMAIL, password=ADMIN_PASSWORD)
    )
    assert created is True
    assert user.role == "admin"
    assert user.status == "active"
    assert user.email == ADMIN_EMAIL

    same_user, created_again = asyncio.run(
        ensure_admin(database_url=url, email=ADMIN_EMAIL, password=ADMIN_PASSWORD)
    )
    assert created_again is False
    assert same_user.id == user.id
    users = _load_users(url)
    assert len(users) == 1
    assert users[0].role == "admin"


def test_ensure_admin_elevates_existing_customer(tmp_path: Path) -> None:
    url = _database_url(tmp_path)
    _create_tables(url)
    asyncio.run(ensure_admin(database_url=url, email=ADMIN_EMAIL, password=ADMIN_PASSWORD))

    # Simula una cuenta existente degradada a customer/disabled.
    async def demote() -> None:
        engine = create_async_engine(url)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with sessions() as session:
                result = await session.execute(select(User))
                user = result.scalar_one()
                user.role = "customer"
                user.status = "disabled"
                await session.commit()
        finally:
            await engine.dispose()

    asyncio.run(demote())

    promoted, created = asyncio.run(
        ensure_admin(database_url=url, email=ADMIN_EMAIL, password=ADMIN_PASSWORD)
    )
    assert created is False
    assert promoted.role == "admin"
    assert promoted.status == "active"
