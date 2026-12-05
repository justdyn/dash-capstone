import pytest

from app.controllers.curriculum import curriculum_controller
from app.controllers.user import user_controller
from app.models.simkur import Course, ImportBatch
from app.schemas.user import UserCreate
from app.services.followups import evaluate_sides


def _login(client, email: str) -> dict:
    token = client.post(
        "/api/v1/auth/login", data={"username": email, "password": "password12"}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def mapped_course(db_session):
    cpl = curriculum_controller.upsert_cpl(db_session, "CPL-08", "Contoh")
    cpmk = curriculum_controller.upsert_cpmk(db_session, "CPMK-01", "Contoh")
    course = Course(code="SI2514024", name="Pemrograman Web")
    db_session.add(course)
    db_session.flush()
    curriculum_controller.upsert_course_cpmk(db_session, course.id, cpmk.id)
    curriculum_controller.upsert_cpmk_cpl(db_session, cpmk.id, cpl.id, None)
    curriculum_controller.upsert_sub_cpmk(db_session, cpmk.id, "SUB-01", "Praktikum", None)
    db_session.add(
        ImportBatch(
            course_id=course.id,
            course_code=course.code,
            semester="Ganjil 2023/2024",
            semester_key=20231,
            filename="nilai.xlsx",
        )
    )
    db_session.commit()


def test_followup_options_supply_choices_with_exact_imported_semester(
    client, db_session, mapped_course
):
    user_controller.create(
        db_session,
        UserCreate(
            email="fu-options@example.com", password="password12", full_name="A", role="admin"
        ),
    )
    headers = _login(client, "fu-options@example.com")
    options = client.get("/api/v1/followups/form-options?cpl_code=CPL-08", headers=headers)
    assert options.status_code == 200, options.text
    body = options.json()
    assert [item["code"] for item in body["cpls"]] == ["CPL-08"]
    assert [item["code"] for item in body["courses"]] == ["SI2514024"]
    assert [item["code"] for item in body["sub_cpmks"]] == ["SUB-01"]
    assert body["semesters"] == [{"value": "Ganjil 2023/2024", "key": 20231}]
    assert body["defaults"] == {
        "semester": "Ganjil 2023/2024",
        "semester_target": "Genap 2023/2024",
    }
    assert body["target_semesters"] == [
        "Genap 2023/2024",
        "Ganjil 2024/2025",
        "Genap 2024/2025",
        "Ganjil 2025/2026",
    ]


def test_followup_validates_identifiers_terms_and_completion(client, db_session, mapped_course):
    user_controller.create(
        db_session,
        UserCreate(
            email="fu-check@example.com", password="password12", full_name="A", role="admin"
        ),
    )
    unmapped = Course(code="SI0000000", name="Belum terpetakan")
    db_session.add(unmapped)
    db_session.commit()
    headers = _login(client, "fu-check@example.com")
    payload = {
        "cpl_code": "cpl 08",
        "course_code": "SI2514024",
        "sub_cpmk_code": "SUB-01",
        "semester": "Ganjil 2023/2024",
        "semester_target": "Genap 2023/2024",
        "pic": "Koordinator MK",
        "tindakan": "Remedial",
    }
    for field, value, message in [
        ("cpl_code", "CPL-99", "Pilih CPL"),
        ("course_code", "SI0000000", "tidak terpetakan"),
        ("course_code", "SI0000001", "Pilih mata kuliah"),
        ("sub_cpmk_code", "SUB-99", "Pilih Sub-CPMK"),
        ("semester", "Ganjil 23/24", "Ganjil 2023/2024"),
        ("semester_target", "Ganjil 2023/2024", "setelah semester evaluasi"),
        ("semester_target", "Genap 2023/2029", "format seperti"),
        ("tindakan", "x" * 501, "500 karakter"),
    ]:
        response = client.post("/api/v1/followups", headers=headers, json={**payload, field: value})
        assert response.status_code == 422, response.text
        detail = response.json()["detail"][0]
        assert detail["field"] == field and message in detail["message"]
    created = client.post("/api/v1/followups", headers=headers, json=payload)
    assert created.status_code == 201, created.text
    row = created.json()
    path = f"/api/v1/followups/{row['id']}"
    response = client.patch(path, headers=headers, json={"status": "SELESAI"})
    assert response.status_code == 422, response.text
    assert response.json()["detail"][0]["field"] == "catatan_peningkatan"
    done = client.patch(
        path,
        headers=headers,
        json={
            "status": "SELESAI",
            "catatan_peningkatan": "Latihan ditambahkan",
            "sub_cpmk_code": None,
        },
    )
    assert done.status_code == 200, done.text
    assert (done.json()["status"], done.json()["sub_cpmk_code"]) == ("SELESAI", None)
    options = client.get("/api/v1/followups/form-options", headers=headers).json()
    assert options["pic_suggestions"] == ["Koordinator MK"]
    assert options["followup_targets"] == ["Genap 2023/2024"]
    listed = client.get(
        "/api/v1/followups?include_evaluation=true&status=SELESAI&q=remedial",
        headers=headers,
    ).json()
    assert len(listed) == 1
    assert listed[0]["latest_semester_key"] == 20231
    assert listed[0]["evaluation"]["followup_id"] == row["id"]


def test_evaluate_sides_null_when_missing_or_small_n():
    missing = evaluate_sides(
        None, {"semester": "B", "pct_capai": 80, "n": 10, "status": "TERCAPAI"}
    )
    assert missing["before"] is None
    assert missing["delta_pp"] is None
    assert missing["reason"] == "before missing"
    small = evaluate_sides(
        {"semester": "A", "pct_capai": 40, "n": 4, "status": "N_KECIL"},
        {"semester": "B", "pct_capai": 80, "n": 10, "status": "TERCAPAI"},
    )
    assert small["before"] is None
    assert small["reason"] == "before N_KECIL"
    both = evaluate_sides(
        {"semester": "A", "pct_capai": 50, "n": 10, "status": "BELUM"},
        {"semester": "B", "pct_capai": 80, "n": 10, "status": "TERCAPAI"},
    )
    assert both["delta_pp"] == 30.0
    assert both["reason"] is None


def test_followup_crud_and_viewer_block(client, db_session, mapped_course):
    user_controller.create(
        db_session,
        UserCreate(
            email="fu-admin@example.com", password="password12", full_name="A", role="admin"
        ),
    )
    user_controller.create(
        db_session,
        UserCreate(
            email="fu-view@example.com", password="password12", full_name="V", role="viewer"
        ),
    )
    admin = _login(client, "fu-admin@example.com")
    viewer = _login(client, "fu-view@example.com")
    blocked = client.post(
        "/api/v1/followups",
        headers=viewer,
        json={
            "cpl_code": "CPL-08",
            "course_code": "SI2514024",
            "semester": "Ganjil 2023/2024",
            "tindakan": "Ubah rubrik",
            "pic": "Dosen",
            "semester_target": "Ganjil 2024/2025",
        },
    )
    assert blocked.status_code == 403
    created = client.post(
        "/api/v1/followups",
        headers=admin,
        json={
            "cpl_code": " cpl_08 ",
            "course_code": " si2514024 ",
            "semester": "Ganjil 2023/2024",
            "tindakan": "Ubah rubrik",
            "pic": "Dosen",
            "semester_target": "Ganjil 2024/2025",
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert (body["cpl_code"], body["course_code"]) == ("CPL-08", "SI2514024")
    assert body["semester_target_key"] == 20241
    assert body["status"] == "OPEN"
    evaluation = client.get(f"/api/v1/followups/{body['id']}/evaluation", headers=viewer)
    assert evaluation.status_code == 200, evaluation.text
    assert evaluation.json()["before"] is None
    assert evaluation.json()["reason"]
    missing = client.get(
        "/api/v1/followups/00000000-0000-0000-0000-000000000000/evaluation", headers=admin
    )
    assert missing.status_code == 404
    assert missing.json()["detail"] == "Tindak lanjut tidak ditemukan."
