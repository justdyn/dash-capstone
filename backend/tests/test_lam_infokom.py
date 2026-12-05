"""LAM INFOKOM dashboard slice: class sheet from import, program rollup, CPL map, follow-up impact."""

import pytest

from tests.test_cpl_metrics_api import _import_eight, _login, _make_user, _seed


@pytest.fixture()
def admin(client, db_session):
    _make_user(db_session, "lam-admin@example.com", "admin")
    return _login(client, "lam-admin@example.com")


def test_class_sheet_reads_import(client, admin):
    _import_eight(client, admin)
    response = client.get(
        "/api/v1/aggregates/class-sheet",
        headers=admin,
        params={"course_code": "SI2514024", "semester": "Ganjil 2025/2026", "class_section": "A"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["meta"]["kode_mk"] == "SI2514024"
    assert body["meta"]["kelas"] == "A"
    assert body["kpis"]["n"] == len(body["students"]) > 0
    assert body["kpis"]["component_count"] == len(body["components"]) == 19
    assert all(len(s["components"]) == 19 for s in body["students"])


def test_class_sheet_404_without_import(client, admin):
    response = client.get("/api/v1/aggregates/class-sheet", headers=admin, params={"course_code": "XX0000"})
    assert response.status_code == 404


def test_program_rollup_weights_by_sks():
    from app.services.cpl_program import combine_student_scores

    # Course A (3 SKS) gives student X CPL-08 = 80; course B (2 SKS) gives 60 → (240+120)/5 = 72.
    scores, weighting = combine_student_scores({"A": {"X": 80.0}, "B": {"X": 60.0}}, {"A": 3, "B": 2})
    assert weighting == "sks"
    assert scores["X"] == pytest.approx(72.0)
    # One course without SKS → equal weight for all; missing student score in B is excluded.
    scores, weighting = combine_student_scores({"A": {"X": 80.0, "Y": 50.0}, "B": {"X": 60.0}}, {"A": 3, "B": None})
    assert weighting == "equal"
    assert scores == {"X": pytest.approx(70.0), "Y": pytest.approx(50.0)}


def test_program_endpoint_rolls_up_imported_course(client, db_session, admin):
    _import_eight(client, admin)
    _seed(db_session, "dummy_grouped")
    body = client.get("/api/v1/aggregates/program", headers=admin).json()
    assert body["formula_version"] == "cpl-program-v1"
    assert max(c["n"] for c in body["cpls"]) <= body["n_students"] < sum(c["n"] for c in body["cpls"])
    codes = {c["code"] for c in body["cpls"]}
    assert codes
    first = body["cpls"][0]
    assert first["contributors"][0]["course_code"] == "SI2514024"
    # Single contributor: program % equals the per-course % for the same (latest) semester.
    per_course = client.get("/api/v1/aggregates/metrics?course_code=SI2514024", headers=admin).json()
    course_cpl = {u["code"]: u["pct_capai"] for u in per_course["units"] if u["level"] == "cpl"}
    assert first["pct_capai"] == course_cpl[first["code"]]
    assert first["contributors"][0]["pct_capai"] == course_cpl[first["code"]]
    trend = client.get("/api/v1/aggregates/program/trend", headers=admin).json()
    assert len({p["semester"] for p in trend}) >= 2
    assert all(p["contributors"][0]["course_code"] == "SI2514024" for p in trend)


def test_cpl_map_lkps_layout_seed_fields_and_export(client, db_session, admin):
    from app.services.curriculum_seed import apply_mapping_seed

    apply_mapping_seed(db_session)  # default Pemweb seed now carries semester_ke=4, sks=3
    body = client.get("/api/v1/curriculum/cpl-map", headers=admin).json()
    assert body["headers"] == ["CPL", "CPMK", *[f"Semester {n}" for n in range(1, 9)], "Semester belum diisi"]
    row = next(r for r in body["rows"] if "SI2514024" in sum(r["semesters"].values(), []))
    assert row["semesters"]["4"] == ["SI2514024"]
    course = next(c for c in body["courses"] if c["code"] == "SI2514024")
    assert (course["semester_ke"], course["sks"]) == (4, 3)

    # Admin edits semester; viewer cannot; out-of-range rejected.
    _make_user(db_session, "lam-viewer@example.com", "viewer")
    viewer = _login(client, "lam-viewer@example.com")
    assert client.patch("/api/v1/curriculum/courses/SI2514024", headers=viewer, json={"semester_ke": 5, "sks": 3}).status_code == 403
    assert client.patch("/api/v1/curriculum/courses/SI2514024", headers=admin, json={"semester_ke": 9}).status_code == 422
    ok = client.patch("/api/v1/curriculum/courses/SI2514024", headers=admin, json={"semester_ke": None, "sks": 3})
    assert ok.status_code == 200 and ok.json()["semester_ke"] is None
    row = next(r for r in client.get("/api/v1/curriculum/cpl-map", headers=admin).json()["rows"] if "SI2514024" in r["unassigned"])
    assert row["cpl_code"]

    csv_body = client.get("/api/v1/curriculum/cpl-map/export?format=csv", headers=admin)
    assert csv_body.status_code == 200
    lines = csv_body.content.decode("utf-8-sig").splitlines()
    assert lines[1].startswith("CPL,CPMK,Semester 1,") and lines[1].endswith("Semester 8,Semester belum diisi")
    xlsx = client.get("/api/v1/curriculum/cpl-map/export?format=xlsx", headers=viewer)
    assert xlsx.status_code == 200 and xlsx.content[:2] == b"PK"


def test_followup_impact_before_after_and_missing_target(client, db_session, admin):
    _import_eight(client, admin)
    _seed(db_session, "dummy_grouped")
    trend = client.get("/api/v1/aggregates/metrics/trend?course_code=SI2514024", headers=admin).json()
    cpl = next(p for p in trend if p["level"] == "cpl")
    semesters = sorted({p["semester"] for p in trend if p["code"] == cpl["code"]},
                       key=lambda s: next(p["semester_key"] for p in trend if p["semester"] == s))
    pct = {p["semester"]: p["pct_capai"] for p in trend if p["code"] == cpl["code"] and p["level"] == "cpl"}
    base = {"cpl_code": cpl["code"], "course_code": "SI2514024", "tindakan": "Remedial", "pic": "Dosen"}
    done = client.post("/api/v1/followups", headers=admin,
                       json={**base, "semester": semesters[0], "semester_target": semesters[1]}).json()
    impact = client.get(f"/api/v1/followups/{done['id']}/evaluation", headers=admin).json()
    assert impact["before"]["pct_capai"] == pct[semesters[0]]
    assert impact["after"]["pct_capai"] == pct[semesters[1]]
    assert impact["delta_pp"] == pytest.approx(pct[semesters[1]] - pct[semesters[0]], abs=0.05)
    future = client.post("/api/v1/followups", headers=admin,
                         json={**base, "semester": semesters[-1], "semester_target": "Ganjil 2030/2031"}).json()
    missing = client.get(f"/api/v1/followups/{future['id']}/evaluation", headers=admin).json()
    assert missing["after"] is None and missing["delta_pp"] is None  # UI: "Belum ada data semester target"
