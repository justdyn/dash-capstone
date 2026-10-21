import io
import pathlib

from app.controllers.user import user_controller
from app.models.curriculum import SubCpmk
from app.models.simkur import AssessmentComponent
from app.schemas.user import UserCreate

GOLDEN_XLSX = pathlib.Path(__file__).resolve().parents[2] / ".docs" / "dummy-data.xlsx"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _make_admin(db, email: str) -> None:
    user_controller.create(
        db, UserCreate(email=email, password="password12", full_name="Admin", role="admin")
    )


def _login(client, email: str) -> dict:
    return {
        "Authorization": "Bearer "
        + client.post(
            "/api/v1/auth/login", data={"username": email, "password": "password12"}
        ).json()["access_token"]
    }


def _import_golden(client, headers) -> None:
    files = {"file": ("dummy-data.xlsx", io.BytesIO(GOLDEN_XLSX.read_bytes()), XLSX_MIME)}
    r = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files=files,
        data={"semester": "2024/2025-1"},
    )
    assert r.status_code == 201, r.text


def test_seed_and_read_tree(client, db_session):
    _make_admin(db_session, "map-admin@example.com")
    headers = _login(client, "map-admin@example.com")

    seed = client.post("/api/v1/mapping/seed", headers=headers)
    assert seed.status_code == 201, seed.text
    body = seed.json()
    assert body["course_code"] == "SI2514024"
    assert body["cpl_count"] == 2
    assert body["cpmk_count"] == 2
    assert body["sub_cpmk_count"] == 19

    cpls = client.get("/api/v1/cpl", headers=headers)
    assert cpls.status_code == 200
    assert len(cpls.json()) == 2

    tree = client.get("/api/v1/courses/SI2514024/cpmk", headers=headers)
    assert tree.status_code == 200
    data = tree.json()
    assert data["course_code"] == "SI2514024"
    assert len(data["cpmks"]) == 2
    sub_total = sum(len(c["sub_cpmks"]) for c in data["cpmks"])
    assert sub_total == 19


def test_seed_links_components_after_import(client, db_session):
    _make_admin(db_session, "link-admin@example.com")
    headers = _login(client, "link-admin@example.com")

    _import_golden(client, headers)
    seed = client.post("/api/v1/mapping/seed", headers=headers)
    assert seed.status_code == 201
    assert seed.json()["components_linked"] == 19

    unlinked = (
        db_session.query(AssessmentComponent)
        .filter(AssessmentComponent.sub_cpmk_id.is_(None))
        .count()
    )
    assert unlinked == 0
    assert db_session.query(SubCpmk).count() == 19


def test_viewer_cannot_seed(client, db_session):
    client.post(
        "/api/v1/auth/register",
        json={"email": "map-viewer@example.com", "password": "password12", "full_name": "V"},
    )
    headers = _login(client, "map-viewer@example.com")
    r = client.post("/api/v1/mapping/seed", headers=headers)
    assert r.status_code == 403
