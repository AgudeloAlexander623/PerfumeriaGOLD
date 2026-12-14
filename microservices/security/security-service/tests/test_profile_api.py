from fastapi.testclient import TestClient

from tests.test_auth_api import login, register


# Verifica que el usuario puede cambiar su nombre con la sesión autenticada.
def test_update_profile_changes_name(api_client: TestClient) -> None:
    register(api_client)
    body, _ = login(api_client)
    headers = {"Authorization": f"Bearer {body['accessToken']}"}

    response = api_client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"name": "  Ana Actualizada  "},
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Ana Actualizada"


# Verifica que otros campos se ignoran y nunca alteran identidad ni permisos.
def test_update_profile_ignores_non_name_fields(api_client: TestClient) -> None:
    register(api_client)
    body, _ = login(api_client)
    headers = {"Authorization": f"Bearer {body['accessToken']}"}

    response = api_client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={
            "name": "Ana Segura",
            "email": "attacker@example.com",
            "role": "admin",
            "id": "00000000-0000-0000-0000-000000000000",
            "addresses": [{"city": "Cali"}],
        },
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Ana Segura"
    assert response.json()["email"] == "ana@example.com"
    assert response.json()["role"] == "customer"


# Rechaza nombres vacíos tras normalizar espacios en el cuerpo recibido.
def test_update_profile_rejects_blank_name(api_client: TestClient) -> None:
    register(api_client)
    body, _ = login(api_client)
    headers = {"Authorization": f"Bearer {body['accessToken']}"}

    response = api_client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"name": "   "},
    )

    assert response.status_code == 400
