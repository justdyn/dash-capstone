def test_register_and_login(client):
    r = client.post(
        "/api/v1/auth/register",
        json={
            "email": "op@example.com",
            "password": "password12",
            "full_name": "Operator",
            "role": "admin",
        },
    )
    assert r.status_code == 201
    assert r.json()["email"] == "op@example.com"
    # Client cannot self-assign admin
    assert r.json()["role"] == "viewer"

    bad = client.post(
        "/api/v1/auth/login",
        data={"username": "op@example.com", "password": "wrong"},
    )
    assert bad.status_code == 401

    ok = client.post(
        "/api/v1/auth/login",
        data={"username": "op@example.com", "password": "password12"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]


def test_duplicate_register(client):
    payload = {
        "email": "dup@example.com",
        "password": "password12",
        "full_name": "Dup",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409


def test_register_rejects_short_password(client):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "short@example.com", "password": "short", "full_name": "S"},
    )
    assert r.status_code == 422
