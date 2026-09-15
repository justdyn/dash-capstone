from app.controllers.user import user_controller
from app.core.security import create_access_token
from app.schemas.user import UserCreate


def _register_and_token(client) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "me@example.com",
            "password": "password12",
            "full_name": "Me User",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        data={"username": "me@example.com", "password": "password12"},
    )
    return login.json()["access_token"]


def test_me_requires_auth(client):
    assert client.get("/api/v1/users/me").status_code == 401


def test_me_with_token(client):
    token = _register_and_token(client)
    r = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == "me@example.com"
    assert body["role"] == "viewer"
    assert body["full_name"] == "Me User"


def test_me_rejects_inactive_user(client, db_session):
    user = user_controller.create(
        db_session,
        UserCreate(
            email="dead@example.com",
            password="password12",
            full_name="Dead",
            role="viewer",
        ),
    )
    user.is_active = False
    db_session.commit()

    token = create_access_token(subject=str(user.id))
    r = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401
