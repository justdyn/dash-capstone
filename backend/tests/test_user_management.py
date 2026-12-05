"""Manajemen pengguna oleh Admin — US-02 s.d. US-05 (Tabel 3.1 laporan)."""

from app.controllers.user import user_controller
from app.schemas.user import UserCreate

API = "/api/v1/users"


def _make(db, email, role="admin", password="password12", active=True):
    user = user_controller.create(
        db, UserCreate(email=email, password=password, full_name=email.split("@")[0], role=role)
    )
    if not active:
        user.is_active = False
        db.commit()
    return user


def _auth(client, email, password="password12"):
    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_non_admin_cannot_manage_users(client, db_session):
    _make(db_session, "dosen@example.com", role="dosen")
    h = _auth(client, "dosen@example.com")
    assert client.get(API, headers=h).status_code == 403
    r = client.post(
        API,
        headers=h,
        json={"email": "x@example.com", "full_name": "X", "password": "password12"},
    )
    assert r.status_code == 403
    assert client.get(API).status_code == 401


def test_admin_creates_dosen_who_can_login(client, db_session):
    _make(db_session, "admin@example.com")
    h = _auth(client, "admin@example.com")
    r = client.post(
        API,
        headers=h,
        json={
            "email": "Budi@Kampus.ac.id",
            "full_name": "  Budi   Santoso ",
            "password": "rahasia123",
            "role": "dosen",
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["email"] == "budi@kampus.ac.id"
    assert body["full_name"] == "Budi Santoso"
    assert body["role"] == "dosen" and body["is_active"] is True
    assert "hashed_password" not in body and "password" not in body

    me = client.get(f"{API}/me", headers=_auth(client, "budi@kampus.ac.id", "rahasia123"))
    assert me.json()["role"] == "dosen"


def test_create_validates_and_blocks_duplicates(client, db_session):
    _make(db_session, "admin@example.com")
    h = _auth(client, "admin@example.com")
    ok = {"email": "a@example.com", "full_name": "A", "password": "password12", "role": "dosen"}
    assert client.post(API, headers=h, json=ok).status_code == 201
    dup = client.post(API, headers=h, json={**ok, "email": "A@EXAMPLE.com"})
    assert dup.status_code == 409
    assert (
        client.post(
            API, headers=h, json={**ok, "email": "b@example.com", "role": "rektor"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            API, headers=h, json={**ok, "email": "c@example.com", "password": "pendek"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            API, headers=h, json={**ok, "email": "d@example.com", "full_name": "   "}
        ).status_code
        == 422
    )


def test_list_search_and_filter(client, db_session):
    _make(db_session, "admin@example.com")
    _make(db_session, "siti@example.com", role="dosen")
    _make(db_session, "andi@example.com", role="dosen", active=False)
    h = _auth(client, "admin@example.com")
    assert len(client.get(API, headers=h).json()) == 3
    dosen = client.get(API, headers=h, params={"role": "dosen"}).json()
    assert {u["email"] for u in dosen} == {"siti@example.com", "andi@example.com"}
    aktif = client.get(API, headers=h, params={"role": "dosen", "is_active": "true"}).json()
    assert [u["email"] for u in aktif] == ["siti@example.com"]
    cari = client.get(API, headers=h, params={"q": "SITI"}).json()
    assert [u["email"] for u in cari] == ["siti@example.com"]


def test_update_role_name_password(client, db_session):
    _make(db_session, "admin@example.com")
    target = _make(db_session, "dosen@example.com", role="dosen")
    h = _auth(client, "admin@example.com")
    r = client.patch(
        f"{API}/{target.id}",
        headers=h,
        json={"full_name": "Dr. Dosen", "role": "admin", "password": "barubaru99"},
    )
    assert r.status_code == 200, r.text
    assert r.json()["full_name"] == "Dr. Dosen" and r.json()["role"] == "admin"
    _auth(client, "dosen@example.com", "barubaru99")


def test_update_email_conflict(client, db_session):
    _make(db_session, "admin@example.com")
    target = _make(db_session, "dosen@example.com", role="dosen")
    h = _auth(client, "admin@example.com")
    r = client.patch(f"{API}/{target.id}", headers=h, json={"email": "admin@example.com"})
    assert r.status_code == 409


def test_deactivate_blocks_login_but_keeps_account(client, db_session):
    _make(db_session, "admin@example.com")
    target = _make(db_session, "dosen@example.com", role="dosen")
    h = _auth(client, "admin@example.com")
    dh = _auth(client, "dosen@example.com")
    r = client.patch(f"{API}/{target.id}", headers=h, json={"is_active": False})
    assert r.status_code == 200 and r.json()["is_active"] is False
    # sesi lama berhenti, sesi baru ditolak
    assert client.get(f"{API}/me", headers=dh).status_code == 401
    bad = client.post(
        "/api/v1/auth/login", data={"username": "dosen@example.com", "password": "password12"}
    )
    assert bad.status_code == 401
    # data tetap ada & bisa diaktifkan lagi
    assert client.get(f"{API}/{target.id}", headers=h).status_code == 200
    r = client.patch(f"{API}/{target.id}", headers=h, json={"is_active": True})
    assert r.json()["is_active"] is True


def test_admin_cannot_lock_themselves_out(client, db_session):
    admin = _make(db_session, "admin@example.com")
    h = _auth(client, "admin@example.com")
    assert (
        client.patch(f"{API}/{admin.id}", headers=h, json={"is_active": False}).status_code == 400
    )
    assert client.patch(f"{API}/{admin.id}", headers=h, json={"role": "dosen"}).status_code == 400
    # nama sendiri boleh diubah
    assert (
        client.patch(f"{API}/{admin.id}", headers=h, json={"full_name": "Admin Prodi"}).status_code
        == 200
    )


def test_unknown_user_404(client, db_session):
    _make(db_session, "admin@example.com")
    h = _auth(client, "admin@example.com")
    r = client.patch(
        f"{API}/00000000-0000-0000-0000-000000000000", headers=h, json={"full_name": "X"}
    )
    assert r.status_code == 404
