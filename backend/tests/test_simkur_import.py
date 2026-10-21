import io
import pathlib
import uuid

from app.controllers.user import user_controller
from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    ImportBatch,
    Student,
)
from app.schemas.user import UserCreate

GOLDEN_XLSX = pathlib.Path(__file__).resolve().parents[2] / ".docs" / "dummy-data.xlsx"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _make_admin(db, email: str) -> None:
    """Create admin directly — public register forces viewer (see services/auth.py)."""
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


def _upload(client, headers, data: bytes, semester: str = "2024/2025-1", **extra):
    files = {"file": ("dummy-data.xlsx", io.BytesIO(data), XLSX_MIME)}
    form = {"semester": semester, **extra}
    return client.post("/api/v1/imports/simkur", headers=headers, files=files, data=form)


def test_golden_import(client, db_session):
    _make_admin(db_session, "imp-admin@example.com")
    headers = _login(client, "imp-admin@example.com")

    r = _upload(client, headers, GOLDEN_XLSX.read_bytes())
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["student_count"] > 0
    assert body["component_count"] == 19  # cols D..V = Sim Kur IDs 24828..25190
    assert body["course_code"] == "SI2514024"
    assert body["class_section"] == "A"
    assert body["status"] == "success"

    # Spot-check: NIM 10241001 + component 24828 → 75
    score = (
        db_session.query(AssessmentScore)
        .join(Student, AssessmentScore.student_id == Student.id)
        .join(AssessmentComponent, AssessmentScore.component_id == AssessmentComponent.id)
        .filter(Student.nim == "10241001", AssessmentComponent.simkur_code == "24828")
        .first()
    )
    assert score is not None
    assert float(score.score) == 75.0

    # One batch; scores form a complete grid
    assert db_session.query(ImportBatch).count() == 1
    assert (
        db_session.query(AssessmentScore).count()
        == body["student_count"] * body["component_count"]
    )


def test_reimport_same_key_replaces_batch(client, db_session):
    _make_admin(db_session, "reimp-admin@example.com")
    headers = _login(client, "reimp-admin@example.com")

    assert _upload(client, headers, GOLDEN_XLSX.read_bytes()).status_code == 201
    r2 = _upload(client, headers, GOLDEN_XLSX.read_bytes())
    assert r2.status_code == 201

    assert db_session.query(ImportBatch).count() == 1  # replaced, not appended
    body = r2.json()
    assert (
        db_session.query(AssessmentScore).count()
        == body["student_count"] * body["component_count"]
    )


def test_viewer_cannot_import(client, db_session):
    client.post(
        "/api/v1/auth/register",
        json={"email": "viewer@example.com", "password": "password12", "full_name": "V"},
    )
    headers = _login(client, "viewer@example.com")
    r = _upload(client, headers, GOLDEN_XLSX.read_bytes())
    assert r.status_code == 403


def test_bad_file_422_no_partial_rows(client, db_session):
    _make_admin(db_session, "bad-admin@example.com")
    headers = _login(client, "bad-admin@example.com")

    r = _upload(client, headers, b"this is not an xlsx file")
    assert r.status_code == 422
    assert "errors" in r.json()

    assert db_session.query(ImportBatch).count() == 0
    assert db_session.query(Student).count() == 0


def test_unauthenticated_rejected(client, db_session):
    r = _upload(client, {}, GOLDEN_XLSX.read_bytes())
    assert r.status_code == 401


def test_list_and_detail_endpoints(client, db_session):
    _make_admin(db_session, "list-admin@example.com")
    headers = _login(client, "list-admin@example.com")

    created = _upload(client, headers, GOLDEN_XLSX.read_bytes()).json()

    lst = client.get("/api/v1/imports", headers=headers)
    assert lst.status_code == 200
    assert len(lst.json()) == 1

    detail = client.get(f"/api/v1/imports/{created['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["course_code"] == "SI2514024"

    errs = client.get(f"/api/v1/imports/{created['id']}/errors", headers=headers)
    assert errs.status_code == 200
    assert errs.json()["errors"] == []


def test_admin_delete_removes_batch_and_scores_keeps_students(client, db_session):
    _make_admin(db_session, "del-admin@example.com")
    headers = _login(client, "del-admin@example.com")
    created = _upload(client, headers, GOLDEN_XLSX.read_bytes()).json()
    assert db_session.query(Student).count() > 0
    student_count = db_session.query(Student).count()

    r = client.delete(f"/api/v1/imports/{created['id']}", headers=headers)
    assert r.status_code == 204

    assert db_session.query(ImportBatch).count() == 0
    assert db_session.query(AssessmentScore).count() == 0
    assert db_session.query(Student).count() == student_count
    assert db_session.query(AssessmentComponent).count() > 0


def test_viewer_cannot_delete_import(client, db_session):
    _make_admin(db_session, "del-owner@example.com")
    owner = _login(client, "del-owner@example.com")
    created = _upload(client, owner, GOLDEN_XLSX.read_bytes()).json()

    client.post(
        "/api/v1/auth/register",
        json={"email": "del-viewer@example.com", "password": "password12", "full_name": "V"},
    )
    headers = _login(client, "del-viewer@example.com")
    r = client.delete(f"/api/v1/imports/{created['id']}", headers=headers)
    assert r.status_code == 403
    assert db_session.query(ImportBatch).count() == 1


def test_delete_missing_import_404(client, db_session):
    _make_admin(db_session, "del-miss@example.com")
    headers = _login(client, "del-miss@example.com")
    r = client.delete(f"/api/v1/imports/{uuid.uuid4()}", headers=headers)
    assert r.status_code == 404
