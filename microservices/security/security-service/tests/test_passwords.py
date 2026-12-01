import pytest
from argon2 import PasswordHasher

from app.domain.errors import AuthError
from app.domain.passwords import PasswordService


# Comprueba que Argon2id usa una sal distinta y verifica en ambos sentidos.
def test_hash_is_salted_and_verifies() -> None:
    service = PasswordService()
    password = "frase-secreta-larga-2026"

    first = service.hash_password(password)
    second = service.hash_password(password)

    assert first != second
    assert first.startswith("$argon2id$")
    assert service.verify(first, password)
    assert not service.verify(first, "otra-frase-larga-2026")


# Detecta hashes generados con parámetros anteriores para forzar el rehash.
def test_needs_rehash_uses_current_parameters() -> None:
    service = PasswordService()
    current = service.hash_password("frase-secreta-larga-2026")

    old_hasher = PasswordHasher(
        time_cost=2,
        memory_cost=19456,
        parallelism=1,
        hash_len=32,
        salt_len=16,
    )
    outdated = old_hasher.hash("frase-secreta-larga-2026")

    assert service.needs_rehash(current) is False
    assert service.needs_rehash(outdated) is True
    assert service.needs_rehash("no-es-un-hash") is True


# Acepta frases largas con espacios internos, como pide ADR-0011.
def test_policy_accepts_long_passphrase() -> None:
    service = PasswordService()

    service.validate_policy(
        "mi frase secreta y larga 2026",
        email="ana@example.com",
        name="Ana Pérez",
    )


# Rechaza contraseñas cortas, solo espacios y valores comunes o personales.
@pytest.mark.parametrize(
    "password",
    [
        "corta",
        "            ",
        "123qweasdzxc",
        "ana@example.com",
        "ANA PÉREZ",
    ],
)
def test_policy_rejects_weak_values(password: str) -> None:
    service = PasswordService()

    with pytest.raises(AuthError) as error:
        service.validate_policy(
            password,
            email="ana@example.com",
            name="Ana Pérez",
        )

    assert error.value.code in {"VALIDATION_ERROR", "WEAK_PASSWORD"}


# La verificación ficticia no lanza y mantiene un coste similar al login real.
def test_dummy_verification_never_raises() -> None:
    PasswordService().verify_dummy("cualquier-valor-de-entrada")
