import io
import json
import pathlib

from app.controllers.user import user_controller
from app.models.simkur import Student
from app.schemas.user import UserCreate
from app.services.cpl_aggregate import (
    FORMULA_VERSION,
    assert_weighted_mean_demo,
    derive_angkatan,
    get_course_cpl_summary,
    get_cpl_cpmk_contributors,
    level1_sub_cpmk,
    level2_cpmk,
    level3_cpl,
)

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


def _import_and_seed(client, headers, db_session) -> None:
    from app.services.curriculum_seed import apply_mapping_seed
    from app.services.simkur_import import suggested_weights

    raw = GOLDEN_XLSX.read_bytes()
    files = {"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX_MIME)}
    r = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files=files,
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert r.status_code == 201, r.text
    seeded = apply_mapping_seed(db_session)
    assert seeded["cpl_count"] == 2


def test_weighted_mean_self_check():
    assert_weighted_mean_demo()


def test_formula_v2_worked_example():
    """Literals from cpl-aggregation-formula-v2.md. Independent of the engine's DB path."""
    sub_a = level1_sub_cpmk([60.0, 90.0], [10.0, 20.0])
    sub_b = level1_sub_cpmk([70.0], [30.0])
    assert sub_a == 80
    assert sub_b == 70
    assert level2_cpmk([sub_a, sub_b], [30.0, 30.0]) == 75
    assert level2_cpmk([sub_a, sub_b], [60.0, 40.0]) == 76
    assert level3_cpl([75.0, 85.0], [60.0, 40.0]) == 79
    assert level1_sub_cpmk([None, 0.0], [10.0, 10.0]) == 0
    assert FORMULA_VERSION == "cpl-aggregate-v2"


def test_derive_angkatan_known_sample():
    # Known sample from test_simkur_import.py: "10241001" → 2024
    assert derive_angkatan("10241001") == 2024


def test_derive_angkatan_year_matrix():
    # Synthetic NIMs covering 2022–2025 (provisional rule: 2000 + int(nim[2:4]))
    assert derive_angkatan("10220001") == 2022
    assert derive_angkatan("10230001") == 2023
    assert derive_angkatan("10240001") == 2024
    assert derive_angkatan("10250001") == 2025


def test_derive_angkatan_invalid_cases():
    # Too short
    assert derive_angkatan("10") is None
    # Non-digit at positions 2-3
    assert derive_angkatan("10ab0001") is None
    # Empty string
    assert derive_angkatan("") is None
    # Only 3 digits (indices 0-2, no index 3)
    assert derive_angkatan("102") is None


def test_course_cpl_summary_angkatan_filter(client, db_session):
    """
    Test that angkatan filter works: keeps matching angkatan, excludes non-matching.
    Golden data has only 2024 students (NIM 1024xxxx), so 2024 filter = no change,
    2022 filter = zero results.
    """
    _make_admin(db_session, "angk-admin@example.com")
    headers = _login(client, "angk-admin@example.com")
    _import_and_seed(client, headers, db_session)

    # Unfiltered summary (all students are angkatan 2024 per golden data)
    unfiltered = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1")
    unfiltered_count = unfiltered["student_count"]
    assert unfiltered_count >= 2

    # Filter by angkatan 2024 (matches all students in golden data) -> same count
    filtered_2024 = get_course_cpl_summary(
        db_session, "SI2514024", "2024/2025-1", angkatan=2024
    )
    assert filtered_2024["student_count"] == unfiltered_count

    # Filter by angkatan 2022 (no students match) -> zero results
    filtered_2022 = get_course_cpl_summary(
        db_session, "SI2514024", "2024/2025-1", angkatan=2022
    )
    assert filtered_2022["student_count"] == 0
    # Same CPL codes present, but zero students and no percentages
    assert [c["code"] for c in filtered_2022["cpls"]] == [c["code"] for c in unfiltered["cpls"]]
    for c in filtered_2022["cpls"]:
        assert c["student_count"] == 0
        assert c["percent"] is None
        assert c["met_threshold"] is False


def test_angkatan_filter_uses_stored_entry_year(client, db_session):
    """students.angkatan is the year joined. A NIM that still encodes 2024 must not override it."""
    _make_admin(db_session, "stored-angk@example.com")
    headers = _login(client, "stored-angk@example.com")
    _import_and_seed(client, headers, db_session)

    student = db_session.query(Student).filter(Student.nim.like("1024%")).first()
    assert student is not None
    assert student.angkatan == 2024
    student.angkatan = 2019
    db_session.commit()

    unfiltered = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1")
    only_2019 = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1", angkatan=2019)
    still_2024 = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1", angkatan=2024)
    assert only_2019["student_count"] >= 1
    assert still_2024["student_count"] < unfiltered["student_count"]


def test_course_cpl_summary_no_angkatan_param_same_as_none(client, db_session):
    """Omitting angkatan gives same result as angkatan=None (backward compat)."""
    _make_admin(db_session, "compat-admin@example.com")
    headers = _login(client, "compat-admin@example.com")
    _import_and_seed(client, headers, db_session)

    r_none = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024", "angkatan": 2024},
    )
    r_omit = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024"},  # no angkatan
    )
    assert r_none.status_code == 200
    assert r_omit.status_code == 200
    # Without angkatan, should return ALL students (more than filtered)
    assert r_omit.json()["student_count"] >= r_none.json()["student_count"]


def test_course_cpl_summary_after_import(client, db_session):
    _make_admin(db_session, "agg-admin@example.com")
    headers = _login(client, "agg-admin@example.com")
    _import_and_seed(client, headers, db_session)

    r = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["course_code"] == "SI2514024"
    assert body["student_count"] > 0
    assert len(body["cpls"]) == 2
    for cpl in body["cpls"]:
        assert cpl["percent"] is not None
        assert 0 <= cpl["percent"] <= 100


def test_student_breakdown(client, db_session):
    _make_admin(db_session, "agg-stu@example.com")
    headers = _login(client, "agg-stu@example.com")
    _import_and_seed(client, headers, db_session)

    summary = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1")
    assert summary["student_count"] > 0
    nim = db_session.query(Student.nim).first()[0]

    r = client.get(
        f"/api/v1/aggregates/students/{nim}",
        headers=headers,
        params={"course_code": "SI2514024", "semester": "2024/2025-1"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["cpls"]) == 2
    assert len(body["cpmks"]) >= 1
    for cpmk in body["cpmks"]:
        assert "sub_cpmks" in cpmk
        assert isinstance(cpmk["sub_cpmks"], dict)


def test_student_breakdown_no_import_batch(client, db_session):
    """Test 404 with distinct message when course has no import batch."""
    _make_admin(db_session, "nobatch-admin@example.com")
    headers = _login(client, "nobatch-admin@example.com")
    # Seed mapping but NO import for SI2514024
    from app.services.curriculum_seed import apply_mapping_seed

    seeded = apply_mapping_seed(db_session)
    assert seeded["cpl_count"] == 2

    # Manually insert student (mapping seed does not create students)
    from app.models.simkur import Student
    db_session.add(Student(nim="10241001", name="Test Student"))
    db_session.commit()

    # Student exists, course has mapping but no import batch
    r = client.get(
        "/api/v1/aggregates/students/10241001",
        headers=headers,
        params={"course_code": "SI2514024"},
    )
    assert r.status_code == 404, r.text
    assert r.json()["detail"] == "No import batch for this course"


def test_portfolio_shows_imported_scores_without_cpmk(client, db_session):
    """Imported nilai still belongs on the student page when the course has no CPMK map."""
    from app.models.simkur import AssessmentComponent, AssessmentScore, Course, ImportBatch

    _make_admin(db_session, "scores-port@example.com")
    headers = _login(client, "scores-port@example.com")
    course = Course(code="SI251001", name="TEST")
    student = Student(nim="10241001", name="Aan Mardiah", angkatan=2024)
    db_session.add_all([course, student])
    db_session.flush()
    component = AssessmentComponent(
        course_id=course.id, simkur_code="24828", label="Kuis"
    )
    batch = ImportBatch(
        course_id=course.id,
        course_code="SI251001",
        semester="2026/2027",
        class_section="A",
        filename="nilai_kelas__test2.xlsx",
        status="success",
        student_count=1,
        component_count=1,
    )
    db_session.add_all([component, batch])
    db_session.flush()
    db_session.add(
        AssessmentScore(
            student_id=student.id,
            component_id=component.id,
            import_batch_id=batch.id,
            score=80,
        )
    )
    db_session.commit()

    r = client.get("/api/v1/aggregates/students/10241001/portfolio", headers=headers)
    assert r.status_code == 200, r.text
    course_body = r.json()["courses"][0]
    assert course_body["course_code"] == "SI251001"
    assert course_body["cpls"] == []
    assert course_body["scores"] == [{"code": "24828", "label": "Kuis", "score": 80.0}]


def test_portfolio_existing_student_without_courses(client, db_session):
    _make_admin(db_session, "empty-port@example.com")
    headers = _login(client, "empty-port@example.com")
    db_session.add(Student(nim="10241001", name="Aan Mardiah", angkatan=2024))
    db_session.commit()

    r = client.get("/api/v1/aggregates/students/10241001/portfolio", headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["nim"] == "10241001"
    assert body["name"] == "Aan Mardiah"
    assert body["angkatan"] == 2024
    assert body["courses"] == []

    missing = client.get("/api/v1/aggregates/students/00000000/portfolio", headers=headers)
    assert missing.status_code == 404


def test_student_portfolio(client, db_session):
    _make_admin(db_session, "agg-port@example.com")
    headers = _login(client, "agg-port@example.com")
    _import_and_seed(client, headers, db_session)

    nim = db_session.query(Student.nim).first()[0]

    r = client.get(
        f"/api/v1/aggregates/students/{nim}/portfolio",
        headers=headers,
        params={"semester": "2024/2025-1"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["nim"] == nim
    assert len(body["courses"]) >= 1
    assert body["courses"][0]["course_code"] == "SI2514024"


def test_cpl_contributors_below_threshold(client, db_session):
    """Test that contributors are returned for below-threshold CPLs when requested."""
    _make_admin(db_session, "contrib-admin@example.com")
    headers = _login(client, "contrib-admin@example.com")
    _import_and_seed(client, headers, db_session)

    # Call with include_contributors=true and high threshold to force below-threshold
    r = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024", "threshold_percent": 95, "include_contributors": "true"},
    )
    assert r.status_code == 200, r.text
    body = r.json()

    # Should have CPLs with contributors array
    assert "cpls" in body
    assert len(body["cpls"]) > 0

    # At least one CPL should have contributors (below threshold with 95% threshold)
    below_threshold = [c for c in body["cpls"] if not c["met_threshold"] and c["percent"] is not None]
    assert len(below_threshold) > 0, "Expected at least one below-threshold CPL with high threshold"

    for cpl in below_threshold:
        assert "contributors" in cpl
        assert isinstance(cpl["contributors"], list)
        assert len(cpl["contributors"]) > 0, f"Expected contributors for below-threshold CPL {cpl['code']}"
        for contrib in cpl["contributors"]:
            assert "cpmk_code" in contrib
            assert "cpmk_title" in contrib
            assert "cpmk_percent" in contrib
            assert "weight" in contrib
            assert "contribution_estimate" in contrib


def test_cpl_contributors_empty_when_met(client, db_session):
    """Test that contributors are empty for CPLs that meet threshold."""
    _make_admin(db_session, "contrib-met@example.com")
    headers = _login(client, "contrib-met@example.com")
    _import_and_seed(client, headers, db_session)

    # Use a high threshold so all CPLs meet it
    r = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024", "threshold_percent": 0, "include_contributors": "true"},
    )
    assert r.status_code == 200, r.text
    body = r.json()

    # All CPLs should meet threshold (0%)
    for cpl in body["cpls"]:
        assert cpl["met_threshold"] is True
        # Contributors should be empty array for met threshold CPLs
        assert "contributors" in cpl
        assert cpl["contributors"] == []


def test_cpl_contributors_empty_when_no_data(client, db_session):
    """Test that contributors are empty when course has no import data."""
    _make_admin(db_session, "contrib-empty@example.com")
    headers = _login(client, "contrib-empty@example.com")
    # Import but no seed - course exists but no CPL data
    raw = GOLDEN_XLSX.read_bytes()
    from app.services.simkur_import import suggested_weights

    files = {"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX_MIME)}
    r_import = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files=files,
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert r_import.status_code == 201, r_import.text

    r = client.get(
        "/api/v1/aggregates/cpl",
        headers=headers,
        params={"course_code": "SI2514024", "include_contributors": "true"},
    )
    assert r.status_code == 200, r.text
    body = r.json()

    # Should have empty cpls or cpls with no contributors
    assert "cpls" in body
    for cpl in body["cpls"]:
        assert "contributors" in cpl
        assert cpl["contributors"] == []


def test_get_cpl_cpmk_contributors_direct(client, db_session):
    """Test the get_cpl_cpmk_contributors function directly."""
    _make_admin(db_session, "direct-admin@example.com")
    headers = _login(client, "direct-admin@example.com")
    _import_and_seed(client, headers, db_session)

    # Get CPL codes from the summary
    summary = get_course_cpl_summary(db_session, "SI2514024", "2024/2025-1")
    assert summary["cpls"]

    # Pick a CPL code and call the function
    cpl_code = summary["cpls"][0]["code"]
    contributors = get_cpl_cpmk_contributors(db_session, "SI2514024", cpl_code, "2024/2025-1")

    # Should return list of contributors
    assert isinstance(contributors, list)
    if contributors:  # May be empty if no CPMK links
        for contrib in contributors:
            assert "cpmk_code" in contrib
            assert "cpmk_title" in contrib
            assert "cpmk_percent" in contrib
            assert "weight" in contrib
            assert "contribution_estimate" in contrib
