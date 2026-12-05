import io
import json
import pathlib

from app.models.curriculum import SubCpmk
from app.models.simkur import AssessmentComponent
from app.services.curriculum_seed import apply_mapping_seed
from app.services.simkur_import import suggested_weights
from tests.test_cpl_metrics_api import _login, _make_user

GOLDEN_XLSX = pathlib.Path(__file__).resolve().parents[2] / ".docs" / "dummy-data.xlsx"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def test_official_mapping_requires_complete_non_demo_mapping(client, db_session):
    from app.controllers.curriculum import curriculum_controller

    apply_mapping_seed(db_session)
    _make_user(db_session, "official-admin@example.com", "admin")
    _make_user(db_session, "official-viewer@example.com", "viewer")
    admin = _login(client, "official-admin@example.com")
    viewer = _login(client, "official-viewer@example.com")
    path = "/api/v1/curriculum/courses/SI2514024"
    payload = {"mapping_status": "RESMI"}
    assert client.patch(path, headers=viewer, json=payload).status_code == 403
    course = curriculum_controller.get_course_by_code(db_session, "SI2514024")
    component = AssessmentComponent(course_id=course.id, simkur_code="not-mapped")
    db_session.add(component)
    db_session.commit()
    incomplete = client.patch(path, headers=admin, json=payload)
    assert incomplete.status_code == 422 and "sub-CPMK" in incomplete.json()["detail"]
    db_session.delete(component)
    db_session.commit()
    approved = client.patch(path, headers=admin, json=payload).json()
    assert (approved["mapping_status"], approved["semester_ke"], approved["sks"]) == ("RESMI", 4, 3)
    demo_seed = pathlib.Path(__file__).resolve().parents[1] / "app/data/seeds/si2514011-mapping-demo.json"
    apply_mapping_seed(db_session, seed_path=demo_seed)
    demo = client.patch("/api/v1/curriculum/courses/SI2514011", headers=admin, json=payload)
    assert demo.status_code == 422 and "[DEMO]" in demo.json()["detail"]


def test_reapplying_seed_only_invalidates_changed_mapping(client, db_session, tmp_path, caplog):
    from app.services.curriculum_seed import DEFAULT_SEED

    apply_mapping_seed(db_session)
    _make_user(db_session, "seed-admin@example.com", "admin")
    admin = _login(client, "seed-admin@example.com")
    path = "/api/v1/curriculum/courses/SI2514024"
    assert client.patch(path, headers=admin, json={"mapping_status": "RESMI"}).json()["mapping_status"] == "RESMI"
    apply_mapping_seed(db_session)
    assert client.patch(path, headers=admin, json={}).json()["mapping_status"] == "RESMI"
    edited_seed = tmp_path / "revised.json"
    payload = json.loads(DEFAULT_SEED.read_text(encoding="utf-8"))
    payload["cpmks"][0]["title"] += " (revisi)"
    edited_seed.write_text(json.dumps(payload), encoding="utf-8")
    apply_mapping_seed(db_session, seed_path=edited_seed)
    assert client.patch(path, headers=admin, json={}).json()["mapping_status"] == "ESTIMASI"
    assert "SI2514024" in caplog.text


def test_seed_writes_cpl_tree(db_session):
    result = apply_mapping_seed(db_session)
    assert result["course_code"] == "SI2514024"
    assert result["cpl_count"] == 2
    assert result["cpmk_count"] == 2
    assert result["sub_cpmk_count"] == 19
    assert db_session.query(SubCpmk).count() == 19


def test_import_after_seed_links_components(client, db_session):
    from app.controllers.user import user_controller
    from app.schemas.user import UserCreate

    apply_mapping_seed(db_session)
    user_controller.create(
        db_session, UserCreate(email="relink-admin@example.com", password="password12", full_name="A", role="admin")
    )
    token = client.post(
        "/api/v1/auth/login", data={"username": "relink-admin@example.com", "password": "password12"}
    ).json()["access_token"]
    raw = GOLDEN_XLSX.read_bytes()
    response = client.post(
        "/api/v1/imports/simkur",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX_MIME)},
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert response.status_code == 201, response.text
    unlinked = (
        db_session.query(AssessmentComponent)
        .filter(AssessmentComponent.sub_cpmk_id.is_(None))
        .count()
    )
    assert unlinked == 0


def test_seed_links_components_after_import(client, db_session):
    from app.controllers.user import user_controller
    from app.schemas.user import UserCreate

    user_controller.create(
        db_session, UserCreate(email="link-admin@example.com", password="password12", full_name="A", role="admin")
    )
    token = client.post(
        "/api/v1/auth/login", data={"username": "link-admin@example.com", "password": "password12"}
    ).json()["access_token"]
    raw = GOLDEN_XLSX.read_bytes()
    response = client.post(
        "/api/v1/imports/simkur",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX_MIME)},
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert response.status_code == 201, response.text
    assert apply_mapping_seed(db_session)["components_linked"] == 19
    unlinked = (
        db_session.query(AssessmentComponent)
        .filter(AssessmentComponent.sub_cpmk_id.is_(None))
        .count()
    )
    assert unlinked == 0
