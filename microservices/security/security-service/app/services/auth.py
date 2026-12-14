import asyncio
import hashlib
import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import ceil
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import JwtIssuer
from app.db.models import PasswordResetToken, User, UserSession
from app.db.repositories import PasswordResetTokenRepository, SessionRepository, UserRepository
from app.domain.errors import AuthError
from app.domain.passwords import PasswordService
from app.domain.users import UserRole, UserStatus
from app.schemas.auth import LoginRequest, RegisterRequest
from app.services.email import EmailDeliveryError, PasswordResetMailer

logger = logging.getLogger(__name__)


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


# Genera hash SHA-256 para tokens opacos sin almacenar el valor original.
def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# Calcula segundos restantes de bloqueo para devolver Retry-After consistente.
def _retry_after_seconds(locked_until: datetime, now: datetime) -> int:
    return max(1, ceil((_as_utc(locked_until) - now).total_seconds()))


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
        password_reset_mailer: PasswordResetMailer,
    ) -> None:
        self._session = session
        self._settings = settings
        self._issuer = issuer
        self._passwords = passwords
        self._password_reset_mailer = password_reset_mailer
        self._users = UserRepository(session)
        self._sessions = SessionRepository(session)
        self._reset_tokens = PasswordResetTokenRepository(session)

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

    # Cambia contraseña autenticada validando la actual y manteniendo refresh tokens.
    async def change_password(
        self, *, user_id: UUID, current_password: str, new_password: str
    ) -> None:
        user = await self._users.get_by_id(user_id)
        if user is None:
            raise AuthError.user_not_found()
        if user.status != UserStatus.ACTIVE.value:
            raise AuthError.account_disabled()

        now = _utcnow()
        if user.password_change_locked_until is not None:
            locked_until = _as_utc(user.password_change_locked_until)
            if locked_until > now:
                raise AuthError.rate_limited(_retry_after_seconds(locked_until, now))
            user.password_change_failed_attempts = 0
            user.password_change_locked_until = None

        matches = await asyncio.to_thread(
            self._passwords.verify,
            user.password_hash,
            current_password,
        )
        if not matches:
            await self._register_password_change_failure(user, now)
            raise AuthError.invalid_current_password()

        if await asyncio.to_thread(
            self._passwords.verify,
            user.password_hash,
            new_password,
        ):
            raise AuthError.password_reused()

        self._passwords.validate_policy(
            new_password, email=user.email, name=user.name, username=user.username
        )

        user.password_hash = await asyncio.to_thread(self._passwords.hash_password, new_password)
        user.password_change_failed_attempts = 0
        user.password_change_locked_until = None
        await self._sessions.revoke_all_for_user(user.id, now)
        await self._session.commit()

    # Solicita recuperación por SMTP y conserva respuesta genérica para cualquier correo.
    async def forgot_password(self, email: str) -> None:
        if not self._password_reset_mailer.is_configured:
            raise AuthError.email_delivery_unavailable()

        normalized = email.casefold()
        user = await self._users.get_by_email(normalized)
        if user is None or user.status != UserStatus.ACTIVE.value:
            return

        now = _utcnow()
        await self._reset_tokens.invalidate_active_for_user(user.id, now)
        raw_token = secrets.token_urlsafe(48)
        token = PasswordResetToken(
            id=uuid4(),
            user_id=user.id,
            token_hash=_hash_token(raw_token),
            expires_at=now + timedelta(minutes=self._settings.password_reset_ttl_minutes),
        )
        self._reset_tokens.add(token)
        await self._session.commit()
        try:
            await asyncio.to_thread(
                self._password_reset_mailer.send_password_reset,
                normalized,
                raw_token,
                self._settings.password_reset_ttl_minutes,
            )
        except EmailDeliveryError as exc:
            token.used_at = _utcnow()
            await self._session.commit()
            logger.error(
                "password_reset_email_delivery_failed user_id=%s error_type=%s",
                user.id,
                type(exc).__name__,
            )

    # Restablece contraseña con token de un solo uso y bloqueo por intentos fallidos.
    async def reset_password(self, *, token: str, new_password: str) -> None:
        token_hash = _hash_token(token)
        reset = await self._reset_tokens.get_by_hash(token_hash, for_update=True)
        now = _utcnow()
        if reset is None:
            raise AuthError.invalid_password_reset_token()

        if reset.locked_until is not None and _as_utc(reset.locked_until) > now:
            raise AuthError.rate_limited(_retry_after_seconds(reset.locked_until, now))
        if reset.used_at is not None or _as_utc(reset.expires_at) <= now:
            await self._register_reset_failure(reset, now)
            raise AuthError.invalid_password_reset_token()

        user = await self._users.get_by_id(reset.user_id)
        if user is None or user.status != UserStatus.ACTIVE.value:
            await self._register_reset_failure(reset, now)
            raise AuthError.invalid_password_reset_token()

        if await asyncio.to_thread(
            self._passwords.verify,
            user.password_hash,
            new_password,
        ):
            raise AuthError.password_reused()

        # Valida política antes de consumir token; errores de política no queman el token.
        self._passwords.validate_policy(
            new_password, email=user.email, name=user.name, username=user.username
        )
        user.password_hash = await asyncio.to_thread(self._passwords.hash_password, new_password)
        user.password_change_failed_attempts = 0
        user.password_change_locked_until = None
        reset.used_at = now
        reset.failed_attempts = 0
        reset.locked_until = None
        await self._sessions.revoke_all_for_user(user.id, now)
        await self._session.commit()

    # Registra intento fallido de verificación de token de recuperación (máx 5).
    async def _register_reset_failure(self, reset: PasswordResetToken, now: datetime) -> None:
        reset.failed_attempts += 1
        if reset.failed_attempts >= self._settings.password_action_max_failed_attempts:
            reset.locked_until = now + timedelta(
                minutes=self._settings.password_action_lockout_minutes
            )
        await self._session.commit()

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

    # Incrementa intentos fallidos y bloquea temporalmente al alcanzar el umbral.
    async def _register_failed_attempt(self, user: User, now: datetime) -> None:
        user.failed_login_attempts += 1

        if user.failed_login_attempts >= self._settings.login_max_failed_attempts:
            user.locked_until = now + timedelta(
                minutes=self._settings.login_lockout_minutes
            )

        await self._session.commit()

    # Incrementa fallos de cambio de contraseña y bloquea al llegar al máximo permitido.
    async def _register_password_change_failure(self, user: User, now: datetime) -> None:
        user.password_change_failed_attempts += 1
        if (
            user.password_change_failed_attempts
            >= self._settings.password_action_max_failed_attempts
        ):
            user.password_change_locked_until = now + timedelta(
                minutes=self._settings.password_action_lockout_minutes
            )
        await self._session.commit()

    # Genera un refresh opaco; la base solo guarda su hash SHA-256.
    @staticmethod
    def _generate_refresh_token() -> str:
        return secrets.token_urlsafe(64)

    # Calcula el hash SHA-256 que se almacena en security_db.
    @staticmethod
    def _hash_refresh_token(token: str) -> str:
        return hashlib.sha256(token.encode()).hexdigest()
