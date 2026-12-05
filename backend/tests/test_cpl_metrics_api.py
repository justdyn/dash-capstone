"""Golden A / A2 and the metrics HTTP seam. Literals are the PRD tables, not service output."""

import csv
import io
import json
import re
from collections import defaultdict
from pathlib import Path

from sqlalchemy import event

from app.controllers.user import user_controller
from app.schemas.user import UserCreate

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / ".docs" / "data-samples"
WORKBOOKS = SAMPLES / "nilai_kelas_SI2514024_dummy_8file"
NILAI = SAMPLES / "dummy_nilai_long.csv"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_NAME = re.compile(r"(\d{4})-(\d{4})-(\d)_kelas-([A-Za-z])")
SKOR_MIN = 66
PROPORSI = 0.75

GOLDEN_A = {
    "Ganjil 2023/2024": {"CPL-DUMMY-1": (64.0, "BELUM"), "CPL-DUMMY-2": (54.0, "BELUM")},
    "Ganjil 2024/2025": {"CPL-DUMMY-1": (75.0, "TERCAPAI"), "CPL-DUMMY-2": (55.0, "BELUM")},
    "Ganjil 2025/2026": {"CPL-DUMMY-1": (80.0, "TERCAPAI"), "CPL-DUMMY-2": (70.0, "BELUM")},
    "Ganjil 2026/2027": {"CPL-DUMMY-1": (82.0, "TERCAPAI"), "CPL-DUMMY-2": (72.0, "BELUM")},
}
GOLDEN_A2 = {
    "Ganjil 2023/2024": {"CPL-08": (57.9, "BELUM"), "CPL-10": (71.1, "BELUM")},
    "Ganjil 2024/2025": {"CPL-08": (60.5, "BELUM"), "CPL-10": (81.6, "TERCAPAI")},
    "Ganjil 2025/2026": {"CPL-08": (67.1, "BELUM"), "CPL-10": (86.8, "TERCAPAI")},
    "Ganjil 2026/2027": {"CPL-08": (72.4, "BELUM"), "CPL-10": (88.2, "TERCAPAI")},
}
SENSITIVITY = {
    "CPL-08": [92, 89, 72, 50, 32],
    "CPL-10": [99, 96, 88, 80, 66],
}


def _make_user(db, email: str, role: str) -> None:
    user_controller.create(
        db, UserCreate(email=email, password="password12", full_name="User", role=role)
    )


def _login(client, email: str) -> dict:
    token = client.post(
        "/api/v1/auth/login", data={"username": email, "password": "password12"}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _semester(name: str) -> tuple[str, str]:
    match = _NAME.search(name)
    assert match, name
    term = "Ganjil" if match.group(3) == "1" else "Genap"
    return f"{term} {match.group(1)}/{match.group(2)}", match.group(4)


def _import_eight(client, headers) -> None:
    files = sorted(WORKBOOKS.glob("nilai_kelas__SI2514024_*_kelas-*.xlsx"))
    assert len(files) == 8, f"expected 8 workbooks, found {len(files)} in {WORKBOOKS}"
    for path in files:
        semester, section = _semester(path.name)
        raw = path.read_bytes()
        from app.services.simkur_import import suggested_weights

        response = client.post(
            "/api/v1/imports/simkur",
            headers=headers,
            files={"file": (path.name, io.BytesIO(raw), XLSX_MIME)},
            data={
                "semester": semester,
                "course_code": "SI2514024",
                "class_section": section,
                "angkatan": "2024",
                "weights": json.dumps(suggested_weights(raw)),
            },
        )
        assert response.status_code == 201, response.text


def _seed(db_session, variant: str) -> None:
    from app.services.curriculum_seed import apply_mapping_seed

    result = apply_mapping_seed(db_session, variant=variant)
    assert result["components_linked"] == 19


def _mapping(path: Path) -> dict[str, tuple[str, str, str, float]]:
    out = {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            out[row["assessment_id"]] = (
                row["sub_cpmk"],
                row["cpmk"],
                row["cpl"],
                float(row["bobot"]),
            )
    return out


def oracle_pct(mapping: dict[str, tuple[str, str, str, float]]) -> dict[tuple[str, str], float]:
    """Plain recompute from the long CSV. Does not call the metrics service."""
    offerings: dict[tuple, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    with NILAI.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["skor"] in ("", None):
                continue
            mapped = mapping.get(row["assessment_id"])
            if mapped is None:
                continue
            sub, cpmk, cpl, bobot = mapped
            key = (row["semester"], row["kelas"], row["nim"])
            offerings[key][sub].append((float(row["skor"]), bobot, cpmk, cpl))
    by_semester: dict[tuple[str, str], list[float]] = defaultdict(list)
    for (semester, _kelas, _nim), subs in offerings.items():
        sub_score = {}
        sub_weight = {}
        cpmk_of = {}
        cpl_of = {}
        for sub, items in subs.items():
            total = sum(item[1] for item in items)
            if total == 0:
                continue
            sub_score[sub] = sum(item[0] * item[1] for item in items) / total
            sub_weight[sub] = total
            cpmk_of[sub] = items[0][2]
            cpl_of[sub] = items[0][3]
        cpmk_pairs: dict[str, list] = defaultdict(list)
        for sub, score in sub_score.items():
            cpmk_pairs[cpmk_of[sub]].append((score, sub_weight[sub], cpl_of[sub]))
        cpl_pairs: dict[str, list] = defaultdict(list)
        for pairs in cpmk_pairs.values():
            total = sum(pair[1] for pair in pairs)
            if total == 0:
                continue
            cpmk_score = sum(pair[0] * pair[1] for pair in pairs) / total
            cpl_pairs[pairs[0][2]].append((cpmk_score, 1.0))
        for cpl, pairs in cpl_pairs.items():
            total = sum(pair[1] for pair in pairs)
            by_semester[(semester, cpl)].append(sum(pair[0] * pair[1] for pair in pairs) / total)
    result = {}
    for key, scores in by_semester.items():
        result[key] = round(sum(1 for score in scores if score >= SKOR_MIN) / len(scores) * 100, 1)
    return result


def _cpl_units(body: dict) -> dict[str, dict]:
    return {unit["code"]: unit for unit in body["units"] if unit["level"] == "cpl"}


def _assert_semester(body: dict, semester: str, expected: dict, oracle: dict) -> None:
    units = _cpl_units(body)
    for code, (pct, status) in expected.items():
        got = units.get(code)
        assert got is not None, f"{semester} {code} missing from units"
        oracle_pct_value = oracle.get((semester, code))
        service_delta = None if got["pct_capai"] is None else round(got["pct_capai"] - pct, 1)
        oracle_delta = None if oracle_pct_value is None else round(oracle_pct_value - pct, 1)
        if got["pct_capai"] is None or abs(got["pct_capai"] - pct) > 1 or got["status"] != status:
            raise AssertionError(
                f"{semester} {code}: service pct {got['pct_capai']} status {got['status']}; "
                f"golden {pct} {status}; delta {service_delta} pp; "
                f"csv oracle {oracle_pct_value} (delta {oracle_delta} pp). "
                "Suspected cause: workbook component weights differ from CSV bobot, "
                "or a class was dropped from the offering pool. Fixtures and literals left unchanged."
            )
        if oracle_pct_value is None or abs(oracle_pct_value - pct) > 1:
            raise AssertionError(
                f"{semester} {code}: csv oracle {oracle_pct_value} vs golden {pct} "
                f"(delta {oracle_delta} pp) while service is {got['pct_capai']}. "
                "Suspected cause: CSV skor/bobot does not match the workbook the service imported. "
                "Fixtures and literals left unchanged."
            )


def test_golden_a_dummy_grouped(client, db_session):
    _make_user(db_session, "metrics-a@example.com", "admin")
    headers = _login(client, "metrics-a@example.com")
    _import_eight(client, headers)
    _seed(db_session, "dummy_grouped")
    oracle = oracle_pct(_mapping(SAMPLES / "dummy_mapping_asesmen.csv"))
    for semester, expected in GOLDEN_A.items():
        response = client.get(
            "/api/v1/aggregates/metrics",
            headers=headers,
            params={"course_code": "SI2514024", "semester": semester},
        )
        assert response.status_code == 200, response.text
        _assert_semester(response.json(), semester, expected, oracle)


def test_golden_a2_and_sensitivity(client, db_session):
    _make_user(db_session, "metrics-a2@example.com", "admin")
    headers = _login(client, "metrics-a2@example.com")
    _import_eight(client, headers)
    _seed(db_session, "estimasi")
    oracle = oracle_pct(_mapping(SAMPLES / "estimated_mapping_pemrograman_web.csv"))
    for semester, expected in GOLDEN_A2.items():
        response = client.get(
            "/api/v1/aggregates/metrics",
            headers=headers,
            params={"course_code": "SI2514024", "semester": semester},
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["params"]["skor_min"] == 66
        assert body["params"]["proporsi_min"] == 0.75
        assert "has_dummy" not in body
        assert body["mapping_status"] == "ESTIMASI"
        _assert_semester(body, semester, expected, oracle)
        v1 = client.get(
            "/api/v1/aggregates/cpl",
            headers=headers,
            params={"course_code": "SI2514024", "semester": semester},
        )
        assert v1.status_code == 200
        assert body["v1_cpls"] == v1.json()["cpls"]

    for code, expected_pcts in SENSITIVITY.items():
        response = client.get(
            f"/api/v1/aggregates/cpl/{code}/sensitivity",
            headers=headers,
            params={"course_code": "SI2514024"},
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["semester"] == "Ganjil 2026/2027"
        got = [row["pct_capai"] for row in body["rows"]]
        for index, (left, right) in enumerate(zip(got, expected_pcts)):
            if left is None or abs(left - right) > 1:
                raise AssertionError(
                    f"{code} cut index {index}: service {left} golden {right} "
                    f"delta {None if left is None else round(left - right, 1)} pp. "
                    "Suspected cause: latest-semester pool or rounding. Literals unchanged."
                )


def test_threshold_change_without_reimport(client, db_session):
    _make_user(db_session, "metrics-thr@example.com", "admin")
    headers = _login(client, "metrics-thr@example.com")
    _import_eight(client, headers)
    _seed(db_session, "dummy_grouped")
    before = client.get(
        "/api/v1/aggregates/metrics",
        headers=headers,
        params={"course_code": "SI2514024", "semester": "Ganjil 2023/2024"},
    ).json()
    assert _cpl_units(before)["CPL-DUMMY-1"]["status"] == "BELUM"
    updated = client.put(
        "/api/v1/thresholds",
        headers=headers,
        json={"scope": "global", "skor_min": 0, "proporsi_min": 0.01, "is_official": False},
    )
    assert updated.status_code == 200, updated.text
    after = client.get(
        "/api/v1/aggregates/metrics",
        headers=headers,
        params={"course_code": "SI2514024", "semester": "Ganjil 2023/2024"},
    ).json()
    assert _cpl_units(after)["CPL-DUMMY-1"]["status"] == "TERCAPAI"
    assert after["params"]["is_official"] is False


def test_metrics_statement_budget(client, db_session):
    _make_user(db_session, "metrics-sql@example.com", "admin")
    headers = _login(client, "metrics-sql@example.com")
    _import_eight(client, headers)
    _seed(db_session, "estimasi")
    client.put(
        "/api/v1/thresholds",
        headers=headers,
        json={"scope": "global", "skor_min": 66, "proporsi_min": 0.75, "is_official": False},
    )
    count = {"n": 0}

    def _count(*_args, **_kwargs):
        count["n"] += 1

    event.listen(db_session.bind, "before_cursor_execute", _count)
    try:
        response = client.get(
            "/api/v1/aggregates/metrics",
            headers=headers,
            params={"course_code": "SI2514024", "semester": "Ganjil 2026/2027"},
        )
    finally:
        event.remove(db_session.bind, "before_cursor_execute", _count)
    assert response.status_code == 200, response.text
    assert count["n"] <= 20, count["n"]


def test_unknown_course_and_cpl_404(client, db_session):
    _make_user(db_session, "metrics-404@example.com", "admin")
    headers = _login(client, "metrics-404@example.com")
    missing = client.get(
        "/api/v1/aggregates/metrics", headers=headers, params={"course_code": "NOPE"}
    )
    assert missing.status_code == 404
    assert missing.json()["detail"] == "Course not found"
    missing_cpl = client.get(
        "/api/v1/aggregates/cpl/NO-CPL/contributors",
        headers=headers,
        params={"course_code": "NOPE"},
    )
    assert missing_cpl.status_code == 404
    assert missing_cpl.json()["detail"] == "Course not found"


def test_viewer_cannot_write_thresholds(client, db_session):
    _make_user(db_session, "metrics-view@example.com", "viewer")
    headers = _login(client, "metrics-view@example.com")
    response = client.put(
        "/api/v1/thresholds",
        headers=headers,
        json={"scope": "global", "skor_min": 66, "proporsi_min": 0.75},
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Hubungi admin prodi untuk mengubah ambang."


def test_angkatan_filter_uses_student_column(client, db_session):
    _make_user(db_session, "metrics-ang@example.com", "admin")
    headers = _login(client, "metrics-ang@example.com")
    _import_eight(client, headers)
    _seed(db_session, "dummy_grouped")
    semester = "Ganjil 2026/2027"
    offering_year: dict[tuple, int] = {}
    with NILAI.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["semester"] != semester:
                continue
            offering_year[(row["kelas"], row["nim"])] = int(row["angkatan"])
    by_year: dict[int, int] = defaultdict(int)
    for angkatan in offering_year.values():
        by_year[angkatan] += 1
    year = min(by_year)
    from app.controllers.simkur import simkur_controller

    wanted = {nim: angkatan for (_kelas, nim), angkatan in offering_year.items()}
    students = simkur_controller.get_students_by_nim(db_session, list(wanted))
    for nim, angkatan in wanted.items():
        student = students.get(nim)
        if student is not None:
            student.angkatan = angkatan
    db_session.commit()
    response = client.get(
        "/api/v1/aggregates/metrics",
        headers=headers,
        params={"course_code": "SI2514024", "semester": semester, "angkatan": year},
    )
    assert response.status_code == 200, response.text
    assert _cpl_units(response.json())["CPL-DUMMY-1"]["n"] == by_year[year]
    empty = client.get(
        "/api/v1/aggregates/metrics",
        headers=headers,
        params={"course_code": "SI2514024", "semester": semester, "angkatan": 1900},
    )
    assert empty.status_code == 200, empty.text
    assert _cpl_units(empty.json()).get("CPL-DUMMY-1", {}).get("n", 0) == 0
