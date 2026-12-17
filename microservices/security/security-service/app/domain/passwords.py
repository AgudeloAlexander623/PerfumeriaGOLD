from importlib.resources import files

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.domain.errors import AuthError

# Política de contraseña común para registro y cambios, según ADR-0011.
PASSWORD_MIN_LENGTH = 12
PASSWORD_MAX_LENGTH = 128

# Hash ficticio con los parámetros vigentes: iguala el coste de un correo inexistente.
DUMMY_PASSWORD_HASH = (
    "$argon2id$v=19$m=65536,t=3,p=1$AoZWaca3P05E3ul6sFfqXw"
    "$VtN65At+AqWrRH5oSbFOhoRFMFAAzEnPwwQrx70MQoI"
)


# Carga la lista local de contraseñas comunes exigida por ADR-0011.
def _load_common_passwords() -> frozenset[str]:
    resource = files("app.data").joinpath("common_passwords.txt")
    values = {
        line.strip().casefold()
        for line in resource.read_text(encoding="utf-8").splitlines()
        if line.strip()
    }

    if len(values) < 1000:
        raise RuntimeError(
            "La lista local de contraseñas comunes debe tener al menos 1000 valores."
        )

    return frozenset(values)


COMMON_PASSWORDS = _load_common_passwords()


class PasswordService:
    """Centraliza hashing Argon2id y la política de contraseñas de ADR-0011/CU-24."""

    # Permite inyectar hasher y lista en pruebas sin tocar el estado global.
    def __init__(
        self,
        hasher: PasswordHasher | None = None,
        common_passwords: frozenset[str] | None = None,
    ) -> None:
        self._hasher = hasher or PasswordHasher(
            time_cost=3,
            memory_cost=65536,
            parallelism=1,
            hash_len=32,
            salt_len=16,
        )
        self._common_passwords = common_passwords or COMMON_PASSWORDS

    # Genera el hash con sal aleatoria; nunca se guarda la contraseña original.
    def hash_password(self, password: str) -> str:
        return self._hasher.hash(password)

    # Compara en tiempo constante y trata un hash corrupto como no válido.
    def verify(self, password_hash: str, password: str) -> bool:
        try:
            return self._hasher.verify(password_hash, password)
        except (VerificationError, InvalidHashError):
            return False

    # Indica si el hash quedó obsoleto tras cambiar los parámetros de Argon2.
    def needs_rehash(self, password_hash: str) -> bool:
        try:
            return self._hasher.check_needs_rehash(password_hash)
        except InvalidHashError:
            return True

    # Ejecuta una verificación ficticia para no filtrar si el correo existe.
    def verify_dummy(self, password: str) -> None:
        self.verify(DUMMY_PASSWORD_HASH, password)

    # Aplica longitud, complejidad, espacios, identidad y lista de contraseñas comunes.
    def validate_policy(
        self,
        password: str,
        *,
        email: str,
        name: str,
        username: str | None = None,
    ) -> None:
        details: list[dict[str, str]] = []

        if not PASSWORD_MIN_LENGTH <= len(password) <= PASSWORD_MAX_LENGTH:
            details.append(
                {
                    "field": "password",
                    "code": "INVALID_LENGTH",
                    "message": "La contraseña debe tener entre 12 y 128 caracteres.",
                }
            )

        if not password.strip() or password.strip() != password:
            details.append(
                {
                    "field": "password",
                    "code": "INVALID_WHITESPACE",
                    "message": "La contraseña no debe tener espacios al inicio o al final.",
                }
            )

        normalized = password.casefold()
        forbidden = {email.casefold(), name.casefold()}
        if username:
            forbidden.add(username.casefold())
        if normalized in forbidden:
            details.append(
                {
                    "field": "password",
                    "code": "CONTAINS_IDENTITY",
                    "message": "La contraseña no debe ser igual a tus datos de identidad.",
                }
            )

        if normalized in self._common_passwords:
            details.append(
                {
                    "field": "password",
                    "code": "TOO_COMMON",
                    "message": "Usa una contraseña más difícil de adivinar.",
                }
            )

        if details:
            raise AuthError.weak_password(details)
