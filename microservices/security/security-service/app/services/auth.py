import asyncio
import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import ceil
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import JwtIssuer
from app.db.models import User, UserSession
from app.db.repositories import SessionRepository, UserRepository
from app.domain.errors import AuthError
from app.domain.passwords import PasswordService
from app.domain.users import UserRole, UserStatus
from app.schemas.auth import LoginRequest, RegisterRequest


@dataclass(frozen=True, slots=True)
class ClientContext:
    """Datos del dispositivo que se guardan junto a la sesión."""

    ip: str | None = None
    user_agent: str | None = None


@dataclass(frozen=True, slots=True)
class IssuedTokens:
    """Par de tokens emitido; el refresh solo debe viajar en cookie."""

    access_token: str
    refresh_token: str
    expires_in: int


@dataclass(frozen=True, slots=True)
class LoginResult:
    """Resultado interno del login antes de serializar el contrato HTTP."""

    user: User
    tokens: IssuedTokens


# Devuelve la hora UTC aunque SQLite haya perdido la zona horaria.
def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


# Genera el instante actual con zona para comparaciones y persistencia.
def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AuthService:
    """Orquesta registro, login, rotación de refresh y logout sobre security_db."""

    # Inyecta dependencias y crea repositorios sobre la misma unidad de trabajo.
    def __init__(
        self,
        *,
        session: AsyncSession,
        settings: Settings,
        issuer: JwtIssuer,
        passwords: PasswordService,
    ) -> None:
        self._session = session
        self._settings = settings
        self._issuer = issuer
        self._passwords = passwords
        self._users = UserRepository(session)
        self._sessions = SessionRepository(session)

    # Crea un customer activo sin iniciar sesión automáticamente (CU-01).
    async def register(self, data: RegisterRequest) -> User:
        email = str(data.email).casefold()

        if await self._users.get_by_email(email) is not None:
            raise AuthError.email_already_registered()

        self._passwords.validate_policy(
            data.password,
            email=email,
            name=data.name,
        )

        # Argon2 consume CPU y memoria; se ejecuta fuera del event loop.
        password_hash = await asyncio.to_thread(
            self._passwords.hash_password,
            data.password,
        )
        user = User(
            id=uuid4(),
            name=data.name,
            email=email,
            password_hash=password_hash,
            role=UserRole.CUSTOMER.value,
            status=UserStatus.ACTIVE.value,
        )
        self._users.add(user)

        try:
            await self._session.commit()
        except IntegrityError as exc:
            # La restricción única cubre la carrera entre dos registros simultáneos.
            await self._session.rollback()
            raise AuthError.email_already_registered() from exc

        await self._session.refresh(user)
        return user

    # Valida credenciales, aplica bloqueo temporal y crea una sesión (CU-02).
    async def login(self, data: LoginRequest, client: ClientContext) -> LoginResult:
        email = str(data.email).casefold()
        user = await self._users.get_by_email(email)
        now = _utcnow()

        if user is None:
            # Verificación ficticia para que el tiempo no revele si el correo existe.
            await asyncio.to_thread(
                self._passwords.verify_dummy,
                data.password,
            )
            raise AuthError.invalid_credentials()

        if user.locked_until is not None:
            locked_until = _as_utc(user.locked_until)

            if locked_until > now:
                retry_after = max(1, ceil((locked_until - now).total_seconds()))
                raise AuthError.rate_limited(retry_after)

            user.failed_login_attempts = 0
            user.locked_until = None

        if user.status != UserStatus.ACTIVE.value:
            raise AuthError.account_disabled()

        password_matches = await asyncio.to_thread(
            self._passwords.verify,
            user.password_hash,
            data.password,
        )
        if not password_matches:
            await self._register_failed_attempt(user, now)
            raise AuthError.invalid_credentials()

        if await asyncio.to_thread(
            self._passwords.needs_rehash,
            user.password_hash,
        ):
            user.password_hash = await asyncio.to_thread(
                self._passwords.hash_password,
                data.password,
            )

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now

        tokens, user_session = self._issue_session_tokens(user, client, now)
        self._sessions.add(user_session)
        await self._session.commit()

        return LoginResult(user=user, tokens=tokens)

    # Rota el refresh de forma atómica y revoca todo si detecta reutilización (CU-03).
    async def refresh(
        self,
        refresh_token: str | None,
        client: ClientContext,
    ) -> IssuedTokens:
        if not refresh_token:
            raise AuthError.invalid_refresh_token()

        token_hash = self._hash_refresh_token(refresh_token)
        user_session = await self._sessions.get_by_token_hash(
            token_hash,
            for_update=True,
        )

        if user_session is None:
            raise AuthError.invalid_refresh_token()

        now = _utcnow()

        if user_session.revoked_at is not None or user_session.replaced_by is not None:
            await self._sessions.revoke_all_for_user(user_session.user_id, now)
            await self._session.commit()
            raise AuthError.invalid_refresh_token()

        if (
            _as_utc(user_session.expires_at) <= now
            or _as_utc(user_session.absolute_expires_at) <= now
        ):
            raise AuthError.invalid_refresh_token()

        user = await self._users.get_by_id(user_session.user_id)
        if user is None:
            raise AuthError.invalid_refresh_token()

        if user.status != UserStatus.ACTIVE.value:
            await self._sessions.revoke_all_for_user(user.id, now)
            await self._session.commit()
            raise AuthError.account_disabled()

        absolute_expires_at = _as_utc(user_session.absolute_expires_at)
        new_refresh_token = self._generate_refresh_token()
        new_session = UserSession(
            id=uuid4(),
            user_id=user.id,
            family_id=user_session.family_id,
            refresh_token_hash=self._hash_refresh_token(new_refresh_token),
            expires_at=min(
                now + timedelta(days=self._settings.refresh_ttl_days),
                absolute_expires_at,
            ),
            absolute_expires_at=absolute_expires_at,
            user_agent=client.user_agent,
            ip=client.ip,
            last_used_at=now,
        )
        self._sessions.add(new_session)

        # Inserta la nueva sesión antes de apuntar replaced_by para respetar la FK.
        await self._session.flush()

        user_session.revoked_at = now
        user_session.replaced_by = new_session.id
        user_session.last_used_at = now
        await self._session.commit()

        access_token = self._issuer.issue_access_token(
            subject=user.id,
            roles=[user.role],
        )
        return IssuedTokens(
            access_token=access_token,
            refresh_token=new_refresh_token,
            expires_in=self._issuer.ttl_seconds,
        )

    # Cierra la sesión actual o todas las del usuario de forma idempotente (CU-04).
    async def logout(
        self,
        refresh_token: str | None,
        *,
        all_sessions: bool,
        user_id: UUID | None,
    ) -> None:
        now = _utcnow()

        if all_sessions:
            if user_id is None:
                raise AuthError.unauthorized()
            await self._sessions.revoke_all_for_user(user_id, now)
            await self._session.commit()
            return

        if not refresh_token:
            return

        user_session = await self._sessions.get_by_token_hash(
            self._hash_refresh_token(refresh_token),
            for_update=True,
        )

        if (
            user_session is None
            or user_session.revoked_at is not None
            or user_session.replaced_by is not None
        ):
            return

        user_session.revoked_at = now
        await self._session.commit()

    # Recupera el perfil autenticado sin volver a consultar el token.
    async def get_user(self, user_id: UUID) -> User | None:
        return await self._users.get_by_id(user_id)

    # Emite access token y crea la sesión inicial con su family_id.
    def _issue_session_tokens(
        self,
        user: User,
        client: ClientContext,
        now: datetime,
    ) -> tuple[IssuedTokens, UserSession]:
        refresh_token = self._generate_refresh_token()
        absolute_expires_at = now + timedelta(
            days=self._settings.session_absolute_ttl_days
        )
        expires_at = min(
            now + timedelta(days=self._settings.refresh_ttl_days),
            absolute_expires_at,
        )

        user_session = UserSession(
            id=uuid4(),
            user_id=user.id,
            family_id=uuid4(),
            refresh_token_hash=self._hash_refresh_token(refresh_token),
            expires_at=expires_at,
            absolute_expires_at=absolute_expires_at,
            user_agent=client.user_agent,
            ip=client.ip,
            last_used_at=now,
        )
        access_token = self._issuer.issue_access_token(
            subject=user.id,
            roles=[user.role],
        )

        return (
            IssuedTokens(
                access_token=access_token,
                refresh_token=refresh_token,
                expires_in=self._issuer.ttl_seconds,
            ),
            user_session,
        )

    # Incrementa el contador y fija el bloqueo al alcanzar el umbral configurado.
    async def _register_failed_attempt(self, user: User, now: datetime) -> None:
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1

        if user.failed_login_attempts >= self._settings.login_max_failed_attempts:
            user.locked_until = now + timedelta(
                minutes=self._settings.login_lockout_minutes
            )

        await self._session.commit()

    # Genera 32 bytes con CSPRNG y los codifica en base64url (43 caracteres).
    def _generate_refresh_token(self) -> str:
        return secrets.token_urlsafe(32)

    # Guarda solo el SHA-256 hexadecimal del refresh, nunca el valor original.
    def _hash_refresh_token(self, token: str) -> str:
        return hashlib.sha256(token.encode("utf-8")).hexdigest()
