"""Sim Kur Excel import: parser + import orchestration.

Golden layout (`.docs/dummy-data.xlsx`, sheet `Nilai Mahasiswa`):
  row 1: `RPS: <course name> - <CODE> | Kelas: <X>`
  row 2: human headers (`No`, `NIM`, `Nama Mahasiswa`, multi-line component labels)
  row 3: machine keys (`no`, `nim`, `nama_mahasiswa`, numeric Sim Kur component IDs)
  row 4+: data rows
"""

import re
from io import BytesIO

from fastapi import status
from openpyxl import load_workbook
from sqlalchemy.orm import Session

from app.controllers.simkur import simkur_controller
from app.exceptions import AppException, ImportValidationError
from app.models.simkur import AssessmentScore, ImportBatch

SHEET_NAME = "Nilai Mahasiswa"
SKIP_KEYS = {"no", "nim", "nama_mahasiswa", "total", "nilai_huruf"}
NIM_KEY = "nim"
NAME_KEY = "nama_mahasiswa"

RPS_RE = re.compile(
    r"RPS:\s*(?P<name>.+?)\s+-\s+(?P<code>[A-Za-z0-9]+)\s*\|\s*Kelas:\s*(?P<kelas>\S+)"
)
WEIGHT_RE = re.compile(r"^\d+(?:[.,]\d+)?$")


def _is_blank(value) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _parse_score(value) -> float | None:
    if _is_blank(value):
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise TypeError(f"score is not a number: {value!r}")
    return float(value)


def parse_simkur_workbook(data: bytes) -> dict:
    """Pure parse + validation. Returns rows/components or errors; raises nothing."""
    try:
        wb = load_workbook(BytesIO(data), data_only=True, read_only=True)
    except Exception:  # noqa: BLE001 — corrupt files raise anything
        return {"errors": [{"row": None, "column": None, "message": "Not a valid .xlsx file"}]}

    if SHEET_NAME not in wb.sheetnames:
        return {
            "errors": [
                {"row": None, "column": None, "message": f"Sheet '{SHEET_NAME}' not found"}
            ]
        }
    ws = wb[SHEET_NAME]

    rows_iter = ws.iter_rows(min_row=1, max_row=3, values_only=True)
    rps_row = next(rows_iter, None)
    label_row = next(rows_iter, None)
    key_row = next(rows_iter, None)

    course_code = course_name = class_section = None
    if rps_row and isinstance(rps_row[0], str):
        m = RPS_RE.search(rps_row[0])
        if m:
            course_name = m.group("name").strip()
            course_code = m.group("code").upper()
            class_section = m.group("kelas")

    nim_col = None
    if key_row is not None:
        for idx, key in enumerate(key_row):
            if isinstance(key, str) and key.strip().lower() == NIM_KEY:
                nim_col = idx
                break
    if nim_col is None:
        return {
            "course_code": course_code,
            "errors": [
                {
                    "row": 3,
                    "column": None,
                    "message": "Machine header row not found (expected 'nim' in the header)",
                }
            ],
        }

    # Column map from row 3 keys (+ row 2 labels for display/weight).
    components: list[dict] = []
    name_col = None
    for idx, key in enumerate(key_row):
        if _is_blank(key):
            continue
        key = str(key).strip().lower()
        if key == NIM_KEY:
            nim_col = idx
        elif key == NAME_KEY:
            name_col = idx
        elif key in SKIP_KEYS:
            continue
        else:
            label = None
            weight = None
            if label_row and idx < len(label_row) and isinstance(label_row[idx], str):
                label = label_row[idx].strip()
                for line in label_row[idx].split("\n"):
                    if WEIGHT_RE.match(line.strip()):
                        weight = float(line.strip().replace(",", "."))
                        break
            components.append(
                {"simkur_code": str(key), "label": label, "weight": weight, "col": idx}
            )

    if not components:
        return {
            "course_code": course_code,
            "errors": [
                {"row": 3, "column": None, "message": "No score component columns found"}
            ],
        }

    errors: list[dict] = []
    data_rows: list[dict] = []
    seen_nims: set[str] = set()
    for row_idx, row in enumerate(ws.iter_rows(min_row=4, values_only=True), start=4):
        if all(_is_blank(v) for v in row):
            continue
        nim_value = row[nim_col] if nim_col < len(row) else None
        if _is_blank(nim_value):
            errors.append({"row": row_idx, "column": NIM_KEY, "message": "NIM is required"})
            continue
        nim = str(nim_value).strip()
        if nim in seen_nims:
            errors.append(
                {"row": row_idx, "column": NIM_KEY, "message": f"Duplicate NIM '{nim}'"}
            )
            continue
        seen_nims.add(nim)

        name = None
        if name_col is not None and name_col < len(row) and not _is_blank(row[name_col]):
            name = str(row[name_col]).strip()

        scores: dict[str, float | None] = {}
        row_ok = True
        for comp in components:
            cell = row[comp["col"]] if comp["col"] < len(row) else None
            try:
                score = _parse_score(cell)
            except (TypeError, ValueError):
                errors.append(
                    {
                        "row": row_idx,
                        "column": comp["simkur_code"],
                        "message": f"Invalid score value: {cell!r}",
                    }
                )
                row_ok = False
                continue
            if score is not None and not (0 <= score <= 100):
                errors.append(
                    {
                        "row": row_idx,
                        "column": comp["simkur_code"],
                        "message": f"Score out of range 0-100: {score}",
                    }
                )
                row_ok = False
                continue
            scores[comp["simkur_code"]] = score
        if row_ok:
            data_rows.append({"nim": nim, "name": name, "scores": scores})

    return {
        "course_code": course_code,
        "course_name": course_name,
        "class_section": class_section,
        "components": [
            {"simkur_code": c["simkur_code"], "label": c["label"], "weight": c["weight"]}
            for c in components
        ],
        "rows": data_rows,
        "ok_rows": len(data_rows),
        "errors": errors,
    }


def run_simkur_import(
    db: Session,
    data: bytes,
    filename: str,
    semester: str,
    course_code_override: str | None,
    class_section_override: str | None,
    created_by,
) -> ImportBatch:
    """Parse then persist in one transaction; re-import same key replaces prior batch."""
    parsed = parse_simkur_workbook(data)
    if parsed["errors"]:
        raise ImportValidationError(parsed["errors"])

    course_code = (course_code_override or parsed.get("course_code") or "").strip().upper()
    class_section = (class_section_override or parsed.get("class_section") or "").strip() or None
    if not course_code:
        raise ImportValidationError(
            [
                {
                    "row": 1,
                    "column": None,
                    "message": "Course code missing: no RPS header row and no course_code override",
                }
            ]
        )

    # --- single transaction below: nothing persists until the final commit ---
    course = simkur_controller.get_course_by_code(db, course_code)
    if course is None:
        course = simkur_controller.create_course(db, course_code, parsed.get("course_name"))
        db.flush()  # materialize course.id for FK use below

    # Re-import same course_code + semester + class_section replaces prior batch.
    prior = simkur_controller.get_batches_by_key(db, course_code, semester, class_section)
    simkur_controller.delete_scores_of_batches(db, [b.id for b in prior])
    for b in prior:
        db.delete(b)

    batch = simkur_controller.create_batch(
        db,
        course_id=course.id,
        course_code=course_code,
        semester=semester,
        class_section=class_section,
        filename=filename,
        status="success",
        student_count=len(parsed["rows"]),
        component_count=len(parsed["components"]),
        created_by=created_by,
        errors_json=None,
    )
    db.flush()  # materialize batch.id for FK use below

    students_by_nim = simkur_controller.get_students_by_nim(db, [r["nim"] for r in parsed["rows"]])
    for r in parsed["rows"]:
        if r["nim"] not in students_by_nim:
            students_by_nim[r["nim"]] = simkur_controller.create_student(
                db, r["nim"], r["name"]
            )
        elif r["name"] and not students_by_nim[r["nim"]].name:
            students_by_nim[r["nim"]].name = r["name"]

    components_by_code = simkur_controller.get_components_by_course(db, course.id)
    for c in parsed["components"]:
        if c["simkur_code"] not in components_by_code:
            components_by_code[c["simkur_code"]] = simkur_controller.create_component(
                db, course.id, c["simkur_code"], c["label"], c["weight"]
            )
    db.flush()  # materialize student/component ids for FK use below

    db.add_all(
        AssessmentScore(
            student_id=students_by_nim[r["nim"]].id,
            component_id=components_by_code[code].id,
            import_batch_id=batch.id,
            score=score,
        )
        for r in parsed["rows"]
        for code, score in r["scores"].items()
    )

    db.commit()
    db.refresh(batch)
    return batch


def delete_import_batch(db: Session, batch_id) -> None:
    batch = simkur_controller.get_batch(db, batch_id)
    if batch is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Import not found")
    simkur_controller.delete_scores_of_batches(db, [batch.id])
    db.delete(batch)
    db.commit()
