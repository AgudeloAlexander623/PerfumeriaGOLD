import pytest
from argon2 import PasswordHasher

from app.domain.errors import AuthError
from app.domain.passwords import PasswordService


# Verifica hash Argon2id con contraseña robusta válida según la política CU-24.
def test_hash_is_salted_and_verifies() -> None:
    service = PasswordService()
    password = "Frase-Segura-Larga-2026"

    first = service.hash_password(password)
    second = service.hash_password(password)

    assert first != second
    assert first.startswith("$argon2id$")
    assert service.verify(first, password)
    assert not service.verify(first, "Otra-Frase-Larga-2026")


# Detecta hashes generados con parámetros anteriores para forzar el rehash.
def test_needs_rehash_uses_current_parameters() -> None:
    service = PasswordService()
    current = service.hash_password("Frase-Segura-Larga-2026")

    old_hasher = PasswordHasher(
        time_cost=2,
        memory_cost=19456,
        parallelism=1,
        hash_len=32,
        salt_len=16,
    )
    outdated = old_hasher.hash("Frase-Segura-Larga-2026")

    assert service.needs_rehash(current) is False
    assert service.needs_rehash(outdated) is True
    assert service.needs_rehash("no-es-un-hash") is True


# Acepta una frase larga sin exigir combinaciones artificiales de caracteres.
def test_policy_accepts_strong_password() -> None:
    service = PasswordService()

    service.validate_policy(
        "mi frase secreta larga 2026",
        email="ana@example.com",
        name="Ana Pérez",
    )


# Rechaza contraseñas cortas, comunes, vacías o iguales a datos personales.
@pytest.mark.parametrize(
    "password",
    [
        "corta",
        "            ",
        "123qweasdzxc",
        "AnaPerez2026!",
    ],
)
def test_policy_rejects_weak_values(password: str) -> None:
    service = PasswordService()

    with pytest.raises(AuthError) as error:
        service.validate_policy(
            password,
            email="ana@example.com",
            name="AnaPerez2026!",
        )

    assert error.value.code == "WEAK_PASSWORD"


# La verificación ficticia no lanza y mantiene un coste similar al login real.
def test_dummy_verification_never_raises() -> None:
    PasswordService().verify_dummy("cualquier-valor-de-entrada")
