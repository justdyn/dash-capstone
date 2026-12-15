import io
import json

from app.models.simkur import Student
from app.services.simkur_import import suggested_weights
from tests.fixture_paths import GOLDEN_XLSX
from tests.test_cpl_aggregate import _import_and_seed, _login, _make_admin


def test_portfolio_course_breakdown_follows_selected_semester(client, db_session):
    _make_admin(db_session, "portfolio-terms@example.com")
    headers = _login(client, "portfolio-terms@example.com")
    _import_and_seed(client, headers, db_session)

    workbook = GOLDEN_XLSX.read_bytes()
    response = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={
            "file": (
                GOLDEN_XLSX.name,
                io.BytesIO(workbook),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
        data={
            "semester": "2025/2026-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(workbook)),
        },
    )
    assert response.status_code == 201, response.text
    nim = db_session.query(Student.nim).first()[0]

    fall = client.get(
        f"/api/v1/aggregates/students/{nim}/portfolio",
        headers=headers,
        params={"semester": "2024/2025-1"},
    )
    spring = client.get(
        f"/api/v1/aggregates/students/{nim}/portfolio",
        headers=headers,
        params={"semester": "2025/2026-1"},
    )

    assert fall.status_code == spring.status_code == 200
    assert fall.json()["courses"]
    assert spring.json()["courses"]
    assert {course["semester"] for course in fall.json()["courses"]} == {"2024/2025-1"}
    assert {course["semester"] for course in spring.json()["courses"]} == {"2025/2026-1"}
