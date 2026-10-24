from app.controllers.user import user_controller
from app.schemas.user import UserCreate
from app.services.followups import evaluate_sides


def _login(client, email: str) -> dict:
    token = client.post(
        "/api/v1/auth/login", data={"username": email, "password": "password12"}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_evaluate_sides_null_when_missing_or_small_n():
    missing = evaluate_sides(None, {"semester": "B", "pct_capai": 80, "n": 10, "status": "TERCAPAI"})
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


def test_followup_crud_and_viewer_block(client, db_session):
    user_controller.create(
        db_session, UserCreate(email="fu-admin@example.com", password="password12", full_name="A", role="admin")
    )
    user_controller.create(
        db_session, UserCreate(email="fu-view@example.com", password="password12", full_name="V", role="viewer")
    )
    from app.controllers.curriculum import curriculum_controller

    curriculum_controller.upsert_cpl(db_session, "CPL-08", "Contoh")
    db_session.commit()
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
            "cpl_code": "CPL-08",
            "course_code": "si2514024",
            "semester": "Ganjil 2023/2024",
            "tindakan": "Ubah rubrik",
            "pic": "Dosen",
            "semester_target": "Ganjil 2024/2025",
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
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
    assert missing.json()["detail"] == "Follow-up not found"
