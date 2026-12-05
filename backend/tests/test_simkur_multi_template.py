"""Multi-template Sim Kur import (PRD `.docs/prd/prds/dynamic-simkur-import.md`).

The corpus in `tests/fixtures/simkur/` is 3 real exports (filled by the seeder), 7 synthetic
"Dosen A-G" templates and 1 AI-made file. Expectations live in `manifest.json`, so adding
template no. 12 is one file + one manifest entry.
"""

import io
import json
import pathlib

import pytest

from app.controllers.user import user_controller
from app.models.simkur import AssessmentComponent, ImportBatch
from app.schemas.user import UserCreate
from app.services.curriculum_seed import apply_mapping_seed
from app.services.simkur_import import (
    parse_simkur_categories,
    parse_simkur_workbook,
    preview_simkur_workbook,
    suggested_weights,
)

FIXTURES = pathlib.Path(__file__).resolve().parent / "fixtures" / "simkur"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MANIFEST = json.loads((FIXTURES / "manifest.json").read_text(encoding="utf-8"))
BY_FILE = {case["file"]: case for case in MANIFEST}


def _bytes(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


def _admin_headers(client, db_session, email: str = "multi-admin@example.com") -> dict:
    user_controller.create(
        db_session, UserCreate(email=email, password="password12", full_name="A", role="admin")
    )
    token = client.post(
        "/api/v1/auth/login", data={"username": email, "password": "password12"}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _upload(client, headers, name: str, weights: dict | None = None, semester="2025/2026-1"):
    raw = _bytes(name)
    return client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={"file": (name, io.BytesIO(raw), XLSX_MIME)},
        data={
            "semester": semester,
            "angkatan": "2024",
            "weights": json.dumps(weights if weights is not None else suggested_weights(raw)),
        },
    )


# ------------------------------------------------------------------ corpus shape


def test_corpus_has_at_least_ten_templates():
    assert len(MANIFEST) >= 10
    assert len({case["course_code"] for case in MANIFEST}) >= 10
    for case in MANIFEST:
        assert (FIXTURES / case["file"]).is_file(), case["file"]


@pytest.mark.parametrize("case", MANIFEST, ids=lambda c: c["file"])
def test_parse_multi_template(case):
    parsed = parse_simkur_workbook(_bytes(case["file"]))

    assert parsed["errors"] == []
    assert parsed["course_code"] == case["course_code"]
    assert parsed["class_section"] == case["class_section"]
    assert parsed["ok_rows"] == case["student_count"]
    got = {c["simkur_code"]: c["weight"] for c in parsed["components"]}
    want = {c["simkur_code"]: c["weight"] for c in case["components"]}
    assert got == pytest.approx(want)
    assert parsed["weight_sum"] == pytest.approx(case["weight_sum"])

    weight_warnings = [w for w in parsed["warnings"] if "sum to" in w["message"]]
    if case["expect"] == "warning":
        assert weight_warnings, "expected a header weight-sum warning"
    else:
        assert not weight_warnings


@pytest.mark.parametrize("case", MANIFEST, ids=lambda c: c["file"])
def test_ids_are_clean_text(case):
    parsed = parse_simkur_workbook(_bytes(case["file"]))
    for row in parsed["rows"]:
        assert not row["nim"].endswith(".0")
        assert row["nim"].strip() == row["nim"]
    for comp in parsed["components"]:
        assert comp["simkur_code"].isdigit()


def test_leading_zero_nims_are_kept():
    from openpyxl import load_workbook

    for name in ("kapsel_SI2515055_X.xlsx", "dosen_c_SI2513003_C.xlsx"):
        ws = load_workbook(FIXTURES / name)["Nilai Mahasiswa"]
        raw = [
            ws.cell(r, 2).value
            for r in range(4, ws.max_row + 1)
            if isinstance(ws.cell(r, 2).value, str) and ws.cell(r, 2).value.startswith("0")
        ]
        nims = {r["nim"] for r in parse_simkur_workbook(_bytes(name))["rows"]}
        assert raw, name
        assert set(raw) <= nims, name


def test_blank_cells_stay_missing_not_zero():
    rows = parse_simkur_workbook(_bytes("dosen_e_SI2515005_B.xlsx"))["rows"]
    values = [v for r in rows for v in r["scores"].values()]
    assert any(v is None for v in values)
    assert all(v is None or 30 <= v <= 100 for v in values)


def test_comma_decimal_weight_without_week_prefix():
    comps = parse_simkur_workbook(_bytes("dosen_f_SI2516006_A.xlsx"))["components"]
    assert [c["weight"] for c in comps] == [12.5, 12.5, 25.0, 25.0, 25.0]


# ------------------------------------------------------------------ validation (F2)


def _sheet(rows: list[list]) -> bytes:
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.title = "Nilai Mahasiswa"
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


HEADER = [
    ["RPS: Uji - SI0000001 | Kelas: A"],
    ["No", "NIM", "Nama Mahasiswa", "Minggu 1\n60.00\nUTS", "Minggu 2\n40.00\nUAS"],
    ["no", "nim", "nama_mahasiswa", 1001, 1002],
]


def test_summary_row_without_nim_is_skipped_with_warning():
    data = _sheet(HEADER + [[1, 10241001, "Ani", 80, 90], [None, None, "RATA-RATA KELAS"]])
    parsed = parse_simkur_workbook(data)
    assert parsed["errors"] == []
    assert parsed["ok_rows"] == 1
    assert any(w["row"] == 5 and "skipped" in w["message"] for w in parsed["warnings"])


def test_row_without_nim_but_with_scores_is_still_an_error():
    data = _sheet(HEADER + [[1, None, "Tanpa NIM", 80, 90]])
    parsed = parse_simkur_workbook(data)
    assert parsed["errors"] and parsed["errors"][0]["column"] == "nim"


def test_missing_header_weight_is_a_warning():
    header = [HEADER[0], ["No", "NIM", "Nama Mahasiswa", "UTS", "Minggu 2\n40\nUAS"], HEADER[2]]
    parsed = parse_simkur_workbook(_sheet(header + [[1, 10241001, "Ani", 80, 90]]))
    assert parsed["weight_sum"] is None
    assert any(w["column"] == "1001" for w in parsed["warnings"])


def test_preview_exposes_summary_warnings_and_categories():
    preview = preview_simkur_workbook(_bytes("dosen_g_SI2517007_C.xlsx"))
    assert preview["course_code"] == "SI2517007"
    assert preview["student_count"] == 25
    assert preview["weight_sum"] == pytest.approx(95)
    assert any("sum to 95" in w["message"] for w in preview["warnings"])
    assert preview["categories"] == []


def test_preview_endpoint_shape(client, db_session):
    headers = _admin_headers(client, db_session)
    raw = _bytes("dmjk_SI2514011_C.xlsx")
    res = client.post(
        "/api/v1/imports/simkur/preview",
        headers=headers,
        files={"file": ("dmjk.xlsx", io.BytesIO(raw), XLSX_MIME)},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["course_code"] == "SI2514011"
    assert body["student_count"] == 35
    assert len(body["components"]) == 13
    assert body["weight_sum"] == pytest.approx(100)
    assert body["warnings"] == []


# ------------------------------------------------------------------ import end to end


@pytest.mark.parametrize(
    "name",
    ["pemweb_SI2514024_A.xlsx", "dmjk_SI2514011_C.xlsx", "kapsel_SI2515055_X.xlsx",
     "dosen_d_SI2514004_A.xlsx", "ai_made_SI2514024_A.xlsx"],
)
def test_import_end_to_end(client, db_session, name):
    case = BY_FILE[name]
    headers = _admin_headers(client, db_session)
    res = _upload(client, headers, name)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["course_code"] == case["course_code"]
    assert body["student_count"] == case["student_count"]
    assert body["component_count"] == len(case["components"])
    assert "unmapped_components" in body and "mapped_weight_pct" in body


def test_all_templates_import_into_one_database(client, db_session):
    headers = _admin_headers(client, db_session)
    for case in MANIFEST:
        if case["file"].startswith("ai_made"):
            continue  # same course key as pemweb; covered by the replace test
        res = _upload(client, headers, case["file"])
        assert res.status_code == 201, (case["file"], res.text)
    assert db_session.query(ImportBatch).count() == len(MANIFEST) - 1


def test_reimport_same_key_replaces_batch(client, db_session):
    headers = _admin_headers(client, db_session)
    assert _upload(client, headers, "pemweb_SI2514024_A.xlsx").status_code == 201
    assert _upload(client, headers, "ai_made_SI2514024_A.xlsx").status_code == 201
    assert db_session.query(ImportBatch).count() == 1


def test_relative_weights_not_summing_to_100_still_import(client, db_session):
    """Weights are relative (see test_simkur_import); a 95 total is a preview warning only."""
    headers = _admin_headers(client, db_session)
    assert _upload(client, headers, "dosen_g_SI2517007_C.xlsx").status_code == 201


# ------------------------------------------------------------------ unmapped components (F3)


def test_unmapped_components_reported_for_course_without_mapping(client, db_session):
    headers = _admin_headers(client, db_session)
    res = _upload(client, headers, "dosen_a_SI2511001_A.xlsx")
    body = res.json()
    assert [c["simkur_code"] for c in body["unmapped_components"]] == ["91000", "91001", "91002"]
    assert body["unmapped_components"][1]["weight"] == 40
    assert body["mapped_weight_pct"] == 0


def test_fully_mapped_course_reports_nothing(client, db_session):
    apply_mapping_seed(db_session)
    headers = _admin_headers(client, db_session)
    body = _upload(client, headers, "pemweb_SI2514024_A.xlsx").json()
    assert body["unmapped_components"] == []
    assert body["mapped_weight_pct"] == 100


def test_partially_mapped_course_percentage(client, db_session):
    apply_mapping_seed(db_session)
    headers = _admin_headers(client, db_session)
    body = _upload(client, headers, "pemweb_SI2514024_A.xlsx").json()
    batch_id = body["id"]
    # Unlink the UTS component (weight 20 of 100) and read the status endpoint.
    comp = (
        db_session.query(AssessmentComponent)
        .filter(AssessmentComponent.simkur_code == "25180")
        .one()
    )
    comp.sub_cpmk_id = None
    db_session.commit()
    status = client.get(f"/api/v1/imports/{batch_id}/mapping-status", headers=headers).json()
    assert [c["simkur_code"] for c in status["unmapped_components"]] == ["25180"]
    assert status["mapped_weight_pct"] == pytest.approx(80)


def test_mapping_status_404(client, db_session):
    headers = _admin_headers(client, db_session)
    res = client.get(
        "/api/v1/imports/00000000-0000-0000-0000-000000000000/mapping-status", headers=headers
    )
    assert res.status_code == 404


# ------------------------------------------------------------------ categories (F6)


def test_categories_from_real_export():
    cats = parse_simkur_categories(_bytes("dmjk_SI2514011_C.xlsx"))
    assert [(c["name"], c["percent"]) for c in cats] == [
        ("Sikap dan Profesionalisme", 5.0),
        ("Tugas", 10.0),
        ("Praktikum", 20.0),
        ("Tes / Ujian (UTS)", 25.0),
        ("Tes / Ujian (UAS)", 40.0),
    ]
    assert cats[0]["components"] == ["24135"]
    every = [code for c in cats for code in c["components"]]
    assert sorted(every) == sorted(c["simkur_code"] for c in BY_FILE["dmjk_SI2514011_C.xlsx"]["components"])


@pytest.mark.parametrize(
    "name", ["pemweb_SI2514024_A.xlsx", "kapsel_SI2515055_X.xlsx", "ai_made_SI2514024_A.xlsx"]
)
def test_category_percentages_sum_to_100(name):
    cats = parse_simkur_categories(_bytes(name))
    assert cats
    assert sum(c["percent"] for c in cats) == pytest.approx(100)


def test_categories_on_synthetic_template():
    cats = parse_simkur_categories(_bytes("dosen_a_SI2511001_A.xlsx"))
    assert cats == [
        {"name": "Tugas", "percent": 20.0, "components": ["91000"]},
        {"name": "Tes / Ujian", "percent": 80.0, "components": ["91001", "91002"]},
    ]


# ------------------------------------------------------------------ seeder (F5)


def test_seeder_is_deterministic(tmp_path):
    from scripts.seed_simkur_templates import fill_workbook

    src = FIXTURES / "source" / "nilai_kelas__SI2514011_2026-12-04.xlsx"
    a, b = tmp_path / "a.xlsx", tmp_path / "b.xlsx"
    assert fill_workbook(src, a, seed=3) == 35
    fill_workbook(src, b, seed=3)
    pa, pb = parse_simkur_workbook(a.read_bytes()), parse_simkur_workbook(b.read_bytes())
    assert pa["rows"] == pb["rows"]
    assert all(v is not None for r in pa["rows"] for v in r["scores"].values())


def test_seeder_keeps_total_formula(tmp_path):
    from openpyxl import load_workbook

    from scripts.seed_simkur_templates import fill_workbook

    src = FIXTURES / "source" / "nilai_kelas__SI2515055_2026-12-04.xlsx"
    out = tmp_path / "k.xlsx"
    fill_workbook(src, out, seed=1, blank_rate=0.2)
    ws = load_workbook(out)["Nilai Mahasiswa"]
    assert str(ws.cell(4, 20).value).startswith("=SUM(")
    assert load_workbook(out).sheetnames == ["Nilai Mahasiswa", "Bentuk Penilaian", "Kategori Nilai"]


# ------------------------------------------------------------------ student create-or-update


def _rename_first_student(name: str, new_name: str, tmp_dir: pathlib.Path) -> bytes:
    from openpyxl import load_workbook

    wb = load_workbook(FIXTURES / name)
    wb["Nilai Mahasiswa"].cell(4, 3).value = new_name
    out = tmp_dir / name
    wb.save(out)
    return out.read_bytes()


def test_students_created_then_reused_across_courses(client, db_session):
    from app.models.simkur import Student

    headers = _admin_headers(client, db_session)
    first = _upload(client, headers, "pemweb_SI2514024_A.xlsx").json()
    assert first["students"] == {"created": 38, "updated": 0, "unchanged": 0, "angkatan_changed": 0}
    again = _upload(client, headers, "pemweb_SI2514024_A.xlsx", semester="2025/2026-2").json()
    assert again["students"]["created"] == 0
    assert again["students"]["unchanged"] == 38
    assert db_session.query(Student).count() == 38


def test_changed_name_is_updated_not_duplicated(client, db_session, tmp_path):
    from app.models.simkur import Student

    headers = _admin_headers(client, db_session)
    _upload(client, headers, "dmjk_SI2514011_C.xlsx")
    raw = _rename_first_student("dmjk_SI2514011_C.xlsx", "Rifat Adly Juliandra", tmp_path)
    res = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={"file": ("dmjk.xlsx", io.BytesIO(raw), XLSX_MIME)},
        data={"semester": "2025/2026-1", "angkatan": "2024", "weights": json.dumps(suggested_weights(raw))},
    )
    body = res.json()
    assert body["students"]["updated"] == 1
    assert body["students"]["unchanged"] == 34
    db_session.expire_all()
    assert db_session.query(Student).filter(Student.nim == "10251005").one().name == "Rifat Adly Juliandra"
    assert db_session.query(Student).count() == 35


def test_angkatan_change_is_counted(client, db_session):
    headers = _admin_headers(client, db_session)
    raw = _bytes("kapsel_SI2515055_X.xlsx")
    _upload(client, headers, "kapsel_SI2515055_X.xlsx")
    res = client.post(
        "/api/v1/imports/simkur",
        headers=headers,
        files={"file": ("k.xlsx", io.BytesIO(raw), XLSX_MIME)},
        data={"semester": "2025/2026-2", "angkatan": "2023", "weights": json.dumps(suggested_weights(raw))},
    )
    assert res.json()["students"]["angkatan_changed"] == 23


# ------------------------------------------------------------------ demo mapping seeds


@pytest.mark.parametrize(
    "seed,fixture",
    [("si2514011-mapping-demo.json", "dmjk_SI2514011_C.xlsx"),
     ("si2515055-mapping-demo.json", "kapsel_SI2515055_X.xlsx")],
)
def test_demo_mapping_covers_every_component(client, db_session, seed, fixture):
    seed_path = pathlib.Path(__file__).resolve().parents[1] / "app" / "data" / "seeds" / seed
    payload = json.loads(seed_path.read_text(encoding="utf-8"))
    assert all(c["title"].startswith("[DEMO]") for c in payload["cpmks"])
    apply_mapping_seed(db_session, seed_path=seed_path)
    headers = _admin_headers(client, db_session)
    body = _upload(client, headers, fixture).json()
    assert body["unmapped_components"] == []
    assert body["mapped_weight_pct"] == 100
    from app.models.simkur import Course

    assert db_session.query(Course).filter(Course.code == payload["course_code"]).one().mapping_status == "ESTIMASI"
