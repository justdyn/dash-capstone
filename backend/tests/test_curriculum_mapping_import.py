import io
import json
from pathlib import Path

from openpyxl import load_workbook
import pytest

from app.controllers.user import user_controller
from app.schemas.user import UserCreate
from app.services.curriculum_seed import DEFAULT_SEED, apply_mapping_seed
from app.services.curriculum_mapping_import import mapping_template
from app.services.curriculum_mapping_import import preview_mapping
from tests.test_cpl_metrics_api import _login
from tests.test_simkur_import import _make_admin, _upload


def _user(db, role, email):
    user_controller.create(db, UserCreate(email=email, password="password12", full_name="User", role=role))


def _template_mapping(cpl_code):
    data = mapping_template()
    wb = load_workbook(io.BytesIO(data))
    wb["MataKuliah"].append(["SI2514024", "Pemrograman Web", 4, 3])
    wb["CPMK"].append(["CPMK-UI-1", "Menerapkan pemrograman", cpl_code, 100])
    wb["SubCPMK"].append(["SUB-UI-1", "Membuat program", "CPMK-UI-1", 100])
    wb["Komponen"].append(["24828", "Tugas", "SUB-UI-1", 100])
    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()


def _cpl_workbook(component_ids=("101",), include_cpl=True):
    wb = load_workbook(io.BytesIO(mapping_template()))
    if not include_cpl:
        wb.remove(wb["CPL"])
    else:
        for index in range(1, 5):
            wb["CPL"].append([f"CPL-{index:02}", f"[DEMO] Kompetensi {index}", 70])
    wb["MataKuliah"].append(["SI201401", "Matematika Diskrit", 2, 3])
    for index in range(1, 4):
        wb["CPMK"].append([f"CPMK-{index}", f"[DEMO] Logika matematika {index}", f"CPL-{index:02}", 100])
        for sub_index in range(1, 3):
            sub = f"SUB-{index}-{sub_index}"
            wb["SubCPMK"].append([sub, f"[DEMO] Capaian {index}.{sub_index}", f"CPMK-{index}", 50])
    subs = [f"SUB-{cpmk}-{sub}" for cpmk in range(1, 4) for sub in range(1, 3)]
    for index, component in enumerate(component_ids):
        wb["Komponen"].append([component, f"[DEMO] Komponen {component}", subs[index % len(subs)], 100])
    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()


def _nilai_workbook():
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.title = "Nilai Mahasiswa"
    ws.append(["RPS: Matematika Diskrit - SI201401 | Kelas: A"])
    ws.append(["No", "NIM", "Nama Mahasiswa", "Kuis 1\n100"])
    ws.append(["no", "nim", "nama_mahasiswa", 101])
    ws.append([1, "10241001", "Mahasiswa Demo", 90])
    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()


def test_template_round_trip_and_apply_idempotently(client, db_session):
    apply_mapping_seed(db_session)
    _user(db_session, "admin", "mapping-admin@example.com")
    headers = _login(client, "mapping-admin@example.com")
    template = client.get("/api/v1/curriculum/mapping/template", headers=headers)
    assert template.status_code == 200
    from app.controllers.curriculum import curriculum_controller
    cpl = curriculum_controller.list_cpls(db_session)[0].code
    body = _template_mapping(cpl)
    preview = client.post("/api/v1/curriculum/mapping/preview", headers=headers, files={"file": ("map.xlsx", body)})
    assert preview.status_code == 200 and preview.json()["errors"] == []
    for _ in range(2):
        applied = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("map.xlsx", body)})
        assert applied.status_code == 201, applied.text
    assert applied.json()["cpmk_count"] == 1
    course_id = curriculum_controller.get_course_by_code(db_session, "SI2514024").id
    assert len(curriculum_controller.list_course_cpmk_ids(db_session, course_id)) == 1


def test_invalid_mapping_does_not_apply_and_viewer_is_forbidden(client, db_session):
    apply_mapping_seed(db_session)
    _user(db_session, "admin", "mapping-check@example.com")
    _user(db_session, "viewer", "mapping-viewer@example.com")
    admin = _login(client, "mapping-check@example.com")
    viewer = _login(client, "mapping-viewer@example.com")
    invalid = _template_mapping("CPL-TIDAK-ADA")
    result = client.post("/api/v1/curriculum/mapping/preview", headers=admin, files={"file": ("bad.xlsx", invalid)})
    assert result.status_code == 200 and result.json()["errors"]
    blocked = client.post("/api/v1/curriculum/mapping", headers=admin, files={"file": ("bad.xlsx", invalid)})
    assert blocked.status_code == 422
    assert client.get("/api/v1/curriculum/mapping/template", headers=viewer).status_code == 403


def test_seed_json_upload_count_matches_service(client, db_session):
    _user(db_session, "admin", "mapping-json@example.com")
    headers = _login(client, "mapping-json@example.com")
    expected = apply_mapping_seed(db_session, seed_path=DEFAULT_SEED)
    db_session.rollback()
    data = DEFAULT_SEED.read_bytes()
    response = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("seed.json", data, "application/json")})
    assert response.status_code == 201, response.text
    assert {key: response.json()[key] for key in expected} == expected


def test_seed_json_can_create_initial_mapping(client, db_session):
    _user(db_session, "admin", "mapping-initial@example.com")
    headers = _login(client, "mapping-initial@example.com")
    response = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("seed.json", DEFAULT_SEED.read_bytes(), "application/json")})
    assert response.status_code == 201, response.text
    assert response.json()["cpl_count"] == 2


def test_nilai_then_mapping_returns_course_cpl_data(client, db_session):
    from tests.fixture_paths import GOLDEN_XLSX

    apply_mapping_seed(db_session)
    _make_admin(db_session, "mapping-aggregate@example.com")
    headers = _login(client, "mapping-aggregate@example.com")
    assert _upload(client, headers, GOLDEN_XLSX.read_bytes()).status_code == 201
    response = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("seed.json", DEFAULT_SEED.read_bytes(), "application/json")})
    assert response.status_code == 201, response.text
    aggregate = client.get("/api/v1/aggregates/cpl", headers=headers, params={"course_code": "SI2514024"})
    assert aggregate.status_code == 200
    assert aggregate.json()["cpls"]


def test_excel_cpl_sheet_creates_cpls_thresholds_and_aggregate(client, db_session):
    _user(db_session, "admin", "mapping-cpl-sheet@example.com")
    headers = _login(client, "mapping-cpl-sheet@example.com")
    nilai = _nilai_workbook()
    imported = client.post("/api/v1/imports/simkur", headers=headers, files={"file": ("nilai.xlsx", nilai)}, data={"semester": "2026/2027-1", "angkatan": "2024", "weights": json.dumps({"101": 100})})
    assert imported.status_code == 201, imported.text
    workbook = _cpl_workbook()
    preview = client.post("/api/v1/curriculum/mapping/preview", headers=headers, files={"file": ("map.xlsx", workbook)})
    assert preview.status_code == 200
    assert preview.json()["errors"] == []
    assert preview.json()["counts"]["cpl_new"] == 4
    applied = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("map.xlsx", workbook)})
    assert applied.status_code == 201, applied.text
    assert applied.json()["cpl_new"] == 4
    from app.services.catalog import list_thresholds
    assert next(row for row in list_thresholds(db_session) if row["cpl_code"] == "CPL-01")["skor_min"] == 70
    aggregate = client.get("/api/v1/aggregates/cpl", headers=headers, params={"course_code": "SI201401"})
    assert aggregate.status_code == 200 and aggregate.json()["cpls"]


def test_cpl_sheet_reapply_counts_updated_and_preserves_unlisted_cpl(client, db_session):
    from app.controllers.curriculum import curriculum_controller

    curriculum_controller.upsert_cpl(db_session, "CPL-OLD", "CPL yang dipakai mata kuliah lain")
    db_session.commit()
    _user(db_session, "admin", "mapping-cpl-reapply@example.com")
    headers = _login(client, "mapping-cpl-reapply@example.com")
    workbook = _cpl_workbook()
    for _ in range(2):
        response = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("map.xlsx", workbook)})
        assert response.status_code == 201, response.text
    assert response.json()["cpl_new"] == 0 and response.json()["cpl_updated"] == 4
    assert curriculum_controller.get_cpl_by_code(db_session, "CPL-OLD") is not None
    assert len([row for row in curriculum_controller.list_cpls(db_session) if row.code.startswith("CPL-")]) == 5


def test_excel_without_cpl_sheet_requires_existing_cpl(db_session):
    result = preview_mapping(db_session, _cpl_workbook(include_cpl=False), "map.xlsx")
    assert any("kode CPL CPL-01 tidak dikenal" in error for error in result["errors"])


def test_duplicate_cpl_sheet_rows_block_apply(client, db_session):
    wb = load_workbook(io.BytesIO(_cpl_workbook()))
    wb["CPL"].append(["CPL-01", "Duplikat", 70])
    output = io.BytesIO()
    wb.save(output)
    _user(db_session, "admin", "mapping-cpl-duplicate@example.com")
    headers = _login(client, "mapping-cpl-duplicate@example.com")
    result = client.post("/api/v1/curriculum/mapping/preview", headers=headers, files={"file": ("duplikat.xlsx", output.getvalue())}).json()
    assert result["errors"]
    applied = client.post("/api/v1/curriculum/mapping", headers=headers, files={"file": ("duplikat.xlsx", output.getvalue())})
    from app.controllers.curriculum import curriculum_controller
    assert applied.status_code == 422
    assert curriculum_controller.list_cpls(db_session) == []


def test_demo_builder_links_every_imported_component(client, db_session, tmp_path):
    from scripts.build_demo_mapping_si201401 import build_demo_workbook

    nilai_path = tmp_path / "nilai-SI201401.xlsx"
    nilai_path.write_bytes(_nilai_workbook())
    mapping_path = build_demo_workbook(nilai_path, tmp_path / "pemetaan-demo.xlsx")
    _user(db_session, "admin", "mapping-builder@example.com")
    headers = _login(client, "mapping-builder@example.com")
    uploaded = client.post("/api/v1/imports/simkur", headers=headers, files={"file": ("nilai.xlsx", nilai_path.read_bytes())}, data={"semester": "2026/2027-1", "angkatan": "2024", "weights": json.dumps({"101": 100})})
    assert uploaded.status_code == 201, uploaded.text
    preview = client.post("/api/v1/curriculum/mapping/preview", headers=headers, files={"file": (mapping_path.name, mapping_path.read_bytes())})
    assert preview.status_code == 200
    assert preview.json()["errors"] == []
    assert preview.json()["warnings"] == []
    assert (preview.json()["counts"]["cpl"], preview.json()["counts"]["cpmk"], preview.json()["counts"]["sub_cpmk"], preview.json()["links"][0]["component_id"]) == (6, 3, 6, "101")


def test_demo_workbook_matches_sidang_nilai_file_when_available(client, db_session):
    from tests.test_simkur_import import _upload
    from scripts.build_demo_mapping_si201401 import build_demo_workbook

    root = Path(__file__).resolve().parents[2]
    nilai_path = root / ".docs/data-samples/sidang-2026-12/nilai_kelas__SI201401_Ganjil-2026-2027_kelas-A.xlsx"
    if not nilai_path.exists():
        pytest.skip("Workbook nilai sidang lokal tidak tersedia.")
    _user(db_session, "admin", "mapping-sidang-file@example.com")
    headers = _login(client, "mapping-sidang-file@example.com")
    nilai = nilai_path.read_bytes()
    assert _upload(client, headers, nilai).status_code == 201
    mapping = build_demo_workbook(nilai_path)
    preview = client.post("/api/v1/curriculum/mapping/preview", headers=headers, files={"file": (mapping.name, mapping.read_bytes())})
    assert preview.status_code == 200
    assert preview.json()["errors"] == []
    assert preview.json()["warnings"] == []
