import io
import json
import pathlib

from app.controllers.user import user_controller
from app.schemas.user import UserCreate
from app.services.export_cpl import DRAFT

GOLDEN = pathlib.Path(__file__).resolve().parents[2] / ".docs" / "dummy-data.xlsx"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _admin(client, db, email: str) -> dict:
    user_controller.create(db, UserCreate(email=email, password="password12", full_name="A", role="admin"))
    token = client.post("/api/v1/auth/login", data={"username": email, "password": "password12"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _import(client, headers, db_session) -> None:
    from app.services.curriculum_seed import apply_mapping_seed
    from app.services.simkur_import import suggested_weights

    raw = GOLDEN.read_bytes()
    response = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={"file": ("dummy-data.xlsx", io.BytesIO(raw), XLSX)},
        data={
            "semester": "2024/2025-1",
            "angkatan": "2024",
            "weights": json.dumps(suggested_weights(raw)),
        },
    )
    assert response.status_code == 201, response.text
    assert apply_mapping_seed(db_session)["cpl_count"] == 2


def test_export_csv_includes_imported_rows_and_has_no_sumber(client, db_session):
    headers = _admin(client, db_session, "exp-real@example.com")
    _import(client, headers, db_session)
    response = client.post(
        "/api/v1/exports",
        headers=headers,
        json={"format": "csv", "course_code": "SI2514024", "semesters": ["2024/2025-1"]},
    )
    assert response.status_code == 200, response.text
    text = response.content.decode("utf-8-sig")
    assert text.splitlines()[0] == DRAFT
    assert "Kode CPL" in text
    assert "Sumber" not in text
    assert "nim" not in text.lower()
    assert "x-rows-excluded-dummy" not in {key.lower() for key in response.headers}
