import sys
sys.path.insert(0, ".")

from tests.test_cpl_aggregate import _make_admin, _login, _import_and_seed
from app.services.cpl_aggregate import DEFAULT_THRESHOLD_PERCENT, _profile_from_courses

def test_portfolio_serializes_new_keys(client, db_session):
    _make_admin(db_session, "port-admin@example.com")
    headers = _login(client, "port-admin@example.com")
    _import_and_seed(client, headers, db_session)
    from app.models.simkur import Student
    nim = db_session.query(Student.nim).first()[0]
    r = client.get(f"/api/v1/aggregates/students/{nim}/portfolio", headers=headers, params={"semester": "2024/2025-1"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert "angkatan" in body
    assert "terms" in body
    assert "cpl_profile" in body
    assert "cpl_timeline" in body
    assert len(body.get("courses", [])) >= 1
    assert body["courses"][0].get("course_code") == "SI2514024"


def test_rollup_literal():
    courses = [
        {"cpls": [{"code": "C1", "title": "T", "percent": 60.0}]},
        {"cpls": [{"code": "C1", "title": "T", "percent": 80.0}]},
        {"cpls": [{"code": "C2", "title": "T2", "percent": None}]},
    ]
    profile = _profile_from_courses(courses)
    c1 = next(p for p in profile if p["code"] == "C1")
    assert c1["percent"] == 70.0
    assert c1["met_threshold"] is True
    assert not any(p["code"] == "C2" for p in profile)
