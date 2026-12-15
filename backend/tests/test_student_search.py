from app.models.simkur import Student
from tests.test_cpl_aggregate import _import_and_seed, _login, _make_admin


def test_students_search_matches_nim_and_name_case_insensitively(client, db_session):
    _make_admin(db_session, "student-search@example.com")
    headers = _login(client, "student-search@example.com")
    _import_and_seed(client, headers, db_session)
    student = db_session.query(Student).first()
    assert student.name

    by_nim = client.get("/api/v1/students", headers=headers, params={"q": student.nim})
    by_name = client.get(
        "/api/v1/students", headers=headers, params={"q": student.name.split()[0].upper()}
    )
    no_match = client.get(
        "/api/v1/students", headers=headers, params={"q": "no-student-matches-this"}
    )

    assert [row["nim"] for row in by_nim.json()["students"]] == [student.nim]
    assert student.nim in {row["nim"] for row in by_name.json()["students"]}
    assert no_match.json()["students"] == []
