import io
import json

from app.controllers.user import user_controller
from app.models.simkur import Course, ImportBatch
from app.schemas.user import UserCreate
from app.services.export_cpl import DRAFT

from tests.fixture_paths import GOLDEN_XLSX
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _admin(client, db, email: str) -> dict:
    user_controller.create(db, UserCreate(email=email, password="password12", full_name="A", role="admin"))
    token = client.post("/api/v1/auth/login", data={"username": email, "password": "password12"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _import(client, headers, db_session) -> None:
    from app.services.curriculum_seed import apply_mapping_seed
    from app.services.simkur_import import suggested_weights

    raw = GOLDEN_XLSX.read_bytes()
    response = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX)},
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert response.status_code == 201, response.text
    assert apply_mapping_seed(db_session)["cpl_count"] == 2


def test_export_csv_includes_imported_rows_and_has_no_sumber(client, db_session):
    headers = _admin(client, db_session, "exp-real@example.com")
    _import(client, headers, db_session)
    response = client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "csv", "course_code": "SI2514024", "semesters": ["2024/2025-1"]},
    )
    assert response.status_code == 200, response.text
    text = response.content.decode("utf-8-sig")
    assert text.splitlines()[0] == DRAFT
    assert "Kode CPL" in text
    assert "Sumber" not in text
    assert "nim" not in text.lower()
    assert "x-rows-excluded-dummy" not in {key.lower() for key in response.headers}


def test_courses_list_returns_imported_courses_with_their_semesters(client, db_session):
    headers = _admin(client, db_session, "exp-courses@example.com")
    _import(client, headers, db_session)
    course = db_session.query(Course).filter_by(code="SI2514024").one()
    assert course.name
    db_session.add_all([
        Course(code="SI100", name="Pemrograman"),
        Course(code="SI300", name="Belum diimpor"),
        ImportBatch(course_code="SI100", semester="Genap 2025/2026", filename="nilai.xlsx"),
        ImportBatch(course_code="SI2514024", semester="2024/2025-1", class_section="B", filename="nilai.xlsx"),
        ImportBatch(course_code="SI2514024", semester="Semester gagal", status="failed", filename="nilai.xlsx"),
    ])
    db_session.commit()

    response = client.get("/api/v1/courses", headers=headers)
    assert response.status_code == 200, response.text
    assert response.json() == [
        {"code": "SI100", "name": "Pemrograman", "semesters": ["Genap 2025/2026"]},
        {"code": "SI2514024", "name": course.name, "semesters": ["2024/2025-1"]},
    ]


def test_courses_list_requires_auth(client):
    assert client.get("/api/v1/courses").status_code == 401


def _post(client, headers, cpl_codes):
    return client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "csv", "course_code": "SI2514024", "semesters": ["2024/2025-1"], "cpl_codes": cpl_codes},
    )


def test_export_filters_by_cpl_codes(client, db_session):
    headers = _admin(client, db_session, "exp-filter@example.com")
    _import(client, headers, db_session)
    full = _post(client, headers, []).content.decode("utf-8-sig")
    rows = [l for l in full.splitlines()[2:] if l and l.split(",")[0].startswith("CPL")]
    assert len(rows) == 2
    code = rows[0].split(",")[0]
    other = rows[1].split(",")[0]
    response = _post(client, headers, [code])
    assert response.status_code == 200, response.text
    text = response.content.decode("utf-8-sig")
    assert text.splitlines()[0] == DRAFT
    assert code in text and other not in text.split("Kode CPL")[1].split("\n\n")[0]


def test_export_unknown_cpl_code_returns_422(client, db_session):
    headers = _admin(client, db_session, "exp-unknown@example.com")
    _import(client, headers, db_session)
    response = _post(client, headers, ["CPL-XX"])
    assert response.status_code == 422
    assert "CPL-XX" in response.text


def test_export_unknown_course_returns_indonesian_404(client, db_session):
    headers = _admin(client, db_session, "exp-empty@example.com")
    response = client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "csv", "course_code": "XX0000000", "semesters": [], "cpl_codes": []},
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "Mata kuliah tidak ditemukan."


def test_export_empty_scope_returns_indonesian_422(client, db_session):
    headers = _admin(client, db_session, "exp-scope@example.com")
    _import(client, headers, db_session)
    response = client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "csv", "course_code": "SI2514024", "semesters": ["1999/2000-1"], "cpl_codes": []},
    )
    assert response.status_code == 422
    assert "Tidak ada data" in response.text


def test_export_xlsx_has_draft_and_notes_sheets(client, db_session):
    from openpyxl import load_workbook

    headers = _admin(client, db_session, "exp-xlsx@example.com")
    _import(client, headers, db_session)
    response = client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "xlsx", "course_code": "SI2514024", "semesters": ["2024/2025-1"], "cpl_codes": []},
    )
    assert response.status_code == 200, response.text
    book = load_workbook(io.BytesIO(response.content))
    assert book.sheetnames == ["DRAFT", "Parameter & Catatan"]
    assert book["DRAFT"]["A1"].value == DRAFT
