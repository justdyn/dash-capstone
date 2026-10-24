import sys
sys.path.insert(0, ".")

from tests.test_cpl_aggregate import (
    _make_admin,
    _login,
    _import_and_seed,
)
from app.models.simkur import Student
from app.services.cpl_aggregate import derive_angkatan

def test_students_list_by_angkatan(client, db_session):
    _make_admin(db_session, "list-admin@example.com")
    headers = _login(client, "list-admin@example.com")
    _import_and_seed(client, headers, db_session)
    student = db_session.query(Student).first()
    nim = student.nim
    # Set angkatan to a year derive_angkatan does NOT return
    derived = derive_angkatan(nim)
    student.angkatan = (derived or 2000) + 1  # different from digit-derived
    db_session.commit()
    r = client.get("/api/v1/students", headers=headers, params={"angkatan": student.angkatan})
    assert r.status_code == 200, r.text
    body = r.json()
    nims = [s["nim"] for s in body.get("students", [])]
    assert nim in nims
    # The digit-derived year must not include this student under that year
    if derived is not None:
        r2 = client.get("/api/v1/students", headers=headers, params={"angkatan": derived})
        assert r2.status_code == 200
        nims2 = [s["nim"] for s in r2.json().get("students", [])]
        assert nim not in nims2
    # q match
    r3 = client.get("/api/v1/students", headers=headers, params={"q": nim})
    assert r3.status_code == 200
    assert nim in [s["nim"] for s in r3.json().get("students", [])]
