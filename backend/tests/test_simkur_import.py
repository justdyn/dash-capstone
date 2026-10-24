import io
import json
import pathlib
import uuid

from app.controllers.user import user_controller
from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    Course,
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


def _workbook(score, nim: str = "10241001", header_weight: str | None = None) -> bytes:
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.title = "Nilai Mahasiswa"
    label = "Kuis" if header_weight is None else f"Kuis\n{header_weight}"
    ws.append(["RPS: Pemrograman Web - SI2514024 | Kelas: A"])
    ws.append(["No", "NIM", "Nama Mahasiswa", label])
    ws.append(["no", "nim", "nama_mahasiswa", "kuis"])
    ws.append([1, nim, "Ani", score])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _upload(
    client,
    headers,
    data: bytes,
    semester: str = "2024/2025-1",
    angkatan: str = "2024",
    include_header_weights: bool = True,
    **extra,
):
    from app.services.simkur_import import suggested_weights

    files = {"file": ("dummy-data.xlsx", io.BytesIO(data), XLSX_MIME)}
    form = {"semester": semester, "angkatan": angkatan, **extra}
    if include_header_weights and "weights" not in form:
        hints = suggested_weights(data)
        if hints:
            form["weights"] = json.dumps(hints)
    return client.post("/api/v1/imports/simkur", headers=headers, files=files, data=form)


def test_numeric_nim_and_component_id_stay_integer_text():
    """Excel stores NIM and Sim Kur ids as numbers. The header value is 10241001, not 10241001.0."""
    sample = (
        pathlib.Path(__file__).resolve().parents[2]
        / ".docs"
        / "data-samples"
        / "nilai_kelas__Test.xlsx"
    )
    from app.services.simkur_import import parse_simkur_workbook

    parsed = parse_simkur_workbook(sample.read_bytes())
    assert parsed["errors"] == []
    assert parsed["rows"][0]["nim"] == "10241001"
    assert parsed["rows"][0]["name"] == "Aan Mardiah"
    assert parsed["components"][0]["simkur_code"] == "24828"


def test_score_accepts_comma_or_point():
    from app.services.simkur_import import parse_simkur_workbook

    comma = parse_simkur_workbook(_workbook("80,5"))
    assert comma["errors"] == []
    assert comma["rows"][0]["scores"]["kuis"] == 80.5
    point = parse_simkur_workbook(_workbook("80.5"))
    assert point["errors"] == []
    assert point["rows"][0]["scores"]["kuis"] == 80.5
    mixed = parse_simkur_workbook(_workbook("8,5.0"))
    assert any("Invalid score" in err["message"] for err in mixed["errors"])


def test_missing_form_weight_is_an_error(client, db_session):
    _make_admin(db_session, "weight-miss@example.com")
    headers = _login(client, "weight-miss@example.com")
    response = _upload(
        client,
        headers,
        _workbook(80, header_weight="5"),
        course_code="SI2514024",
        class_section="A",
        angkatan="2024",
        include_header_weights=False,
    )
    assert response.status_code == 422
    assert any("weight" in err["message"].lower() for err in response.json()["errors"])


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


def test_course_name_form_value_is_stored_and_replaced(client, db_session):
    _make_admin(db_session, "name-admin@example.com")
    headers = _login(client, "name-admin@example.com")
    data = GOLDEN_XLSX.read_bytes()
    form = {"course_code": "SI2514024", "class_section": "A"}

    first = _upload(client, headers, data, course_name="Nama Baru", **form)
    assert first.status_code == 201, first.text
    course = db_session.query(Course).filter(Course.code == "SI2514024").one()
    assert course.name == "Nama Baru"

    second = _upload(client, headers, data, course_name="Nama Lain", **form)
    assert second.status_code == 201, second.text
    db_session.expire_all()
    assert db_session.query(Course).filter(Course.code == "SI2514024").one().name == "Nama Lain"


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


def test_each_import_keeps_its_own_weights(client, db_session):
    _make_admin(db_session, "weight-admin@example.com")
    headers = _login(client, "weight-admin@example.com")
    data = _workbook(80)
    form = {"course_code": "SI2514024", "class_section": "A", "angkatan": "2024"}
    first = _upload(client, headers, data, weights=json.dumps({"kuis": 5}), **form)
    assert first.status_code == 201, first.text
    second = _upload(
        client,
        headers,
        data,
        semester="2024/2025-2",
        weights=json.dumps({"kuis": 9}),
        **form,
    )
    assert second.status_code == 201, second.text

    db_session.expire_all()
    batches = db_session.query(ImportBatch).order_by(ImportBatch.semester).all()
    assert [float(batch.component_weights["kuis"]) for batch in batches] == [5.0, 9.0]
    row = db_session.query(AssessmentComponent).filter(AssessmentComponent.simkur_code == "kuis").one()
    assert row.weight is None


def test_form_angkatan_overrides_nim(client, db_session):
    _make_admin(db_session, "angkatan-admin@example.com")
    headers = _login(client, "angkatan-admin@example.com")
    response = _upload(
        client,
        headers,
        _workbook(80, nim="10221001", header_weight="5"),
        course_code="SI2514024",
        class_section="A",
        angkatan="2024",
        weights=json.dumps({"kuis": 5}),
    )
    assert response.status_code == 201, response.text
    assert response.json()["angkatan"] == 2024
    db_session.expire_all()
    student = db_session.query(Student).filter(Student.nim == "10221001").one()
    assert student.angkatan == 2024
    assert db_session.query(ImportBatch).one().angkatan == 2024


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
