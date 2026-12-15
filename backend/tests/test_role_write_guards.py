from tests.fixture_paths import GOLDEN_XLSX
from tests.test_cpl_metrics_api import _login, _make_user


def test_viewer_cannot_preview_simkur_or_recompute_aggregates(client, db_session):
    _make_user(db_session, "guard-viewer@example.com", "viewer")
    headers = _login(client, "guard-viewer@example.com")
    workbook = GOLDEN_XLSX.read_bytes()

    preview = client.post(
        "/api/v1/imports/simkur/preview",
        headers=headers,
        files={"file": (GOLDEN_XLSX.name, workbook)},
    )
    recompute = client.post("/api/v1/aggregates/recompute", headers=headers)

    assert preview.status_code == 403, preview.text
    assert recompute.status_code == 403, recompute.text


def test_viewer_cannot_preview_or_edit_curriculum_mapping(client, db_session):
    _make_user(db_session, "mapping-guard-viewer@example.com", "viewer")
    headers = _login(client, "mapping-guard-viewer@example.com")
    workbook = GOLDEN_XLSX.read_bytes()

    preview = client.post(
        "/api/v1/curriculum/mapping/preview",
        headers=headers,
        files={"file": (GOLDEN_XLSX.name, workbook)},
    )
    edit_course = client.patch(
        "/api/v1/curriculum/courses/SI2514024",
        headers=headers,
        json={"semester_ke": 4},
    )

    assert preview.status_code == 403, preview.text
    assert edit_course.status_code == 403, edit_course.text
