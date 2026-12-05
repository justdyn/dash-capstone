"""LKPS 2.0 Tabel 2.B.3 Peta Pemenuhan CPL: CPL | CPMK | Semester 1..8 (course codes). Mapping, not %."""

from __future__ import annotations

import csv
import io
from collections import defaultdict

from openpyxl import Workbook
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.exceptions import AppException
from app.services.curriculum_read import mapping_approval_issue

SEMESTERS = list(range(1, 9))
HEADERS = ["CPL", "CPMK", *[f"Semester {n}" for n in SEMESTERS], "Semester belum diisi"]
NOTE = (
    "Disusun dari pemetaan CPL–CPMK–mata kuliah di aplikasi. Bahan untuk mengisi LKPS 2.0 Tabel 2.B.3; "
    "periksa dan salin manual. Mata kuliah ESTIMASI/[DEMO] belum memakai pemetaan resmi prodi."
)


def build_cpl_map(db: Session) -> dict:
    grouped: dict[tuple, dict] = {}
    for cpl_code, cpl_title, cpmk_code, cpmk_title, course in curriculum_controller.cpl_map_rows(db):
        row = grouped.setdefault((cpl_code, cpmk_code), {
            "cpl_code": cpl_code, "cpl_title": cpl_title, "cpmk_code": cpmk_code, "cpmk_title": cpmk_title,
            "semesters": defaultdict(list), "unassigned": [], "estimasi": False,
        })
        bucket = row["semesters"][course.semester_ke] if course.semester_ke else row["unassigned"]
        bucket.append(course.code)
        row["estimasi"] = row["estimasi"] or course.mapping_status == "ESTIMASI" or cpmk_title.startswith("[DEMO]")
    rows = [
        {**row, "semesters": {str(n): row["semesters"].get(n, []) for n in SEMESTERS}}
        for row in grouped.values()
    ]
    courses = [
        {"code": c.code, "name": c.name, "semester_ke": c.semester_ke, "sks": c.sks, "mapping_status": c.mapping_status}
        for c in curriculum_controller.list_courses(db)
    ]
    return {"headers": HEADERS, "rows": rows, "courses": courses, "note": NOTE}


def _table(data: dict) -> list[list[str]]:
    return [
        [r["cpl_code"], r["cpmk_code"], *[", ".join(r["semesters"][str(n)]) for n in SEMESTERS], ", ".join(r["unassigned"])]
        for r in data["rows"]
    ]


def export_cpl_map(db: Session, fmt: str) -> tuple[bytes, str, str]:
    if fmt not in {"csv", "xlsx"}:
        raise AppException(422, "format must be csv or xlsx")
    data = build_cpl_map(db)
    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["Tabel 2.B.3 Peta Pemenuhan CPL"])
        writer.writerow(HEADERS)
        writer.writerows(_table(data))
        writer.writerow([])
        writer.writerow([NOTE])
        return buf.getvalue().encode("utf-8-sig"), "text/csv", "peta-pemenuhan-cpl.csv"
    book = Workbook()
    sheet = book.active
    sheet.title = "Tabel 2.B.3"
    sheet.append(["Tabel 2.B.3 Peta Pemenuhan CPL"])
    sheet.append(HEADERS)
    for row in _table(data):
        sheet.append(row)
    sheet.append([])
    sheet.append([NOTE])
    raw = io.BytesIO()
    book.save(raw)
    return raw.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "peta-pemenuhan-cpl.xlsx"


def update_course_meta(db: Session, code: str, changes: dict) -> dict:
    course = curriculum_controller.get_course_by_code(db, code.strip().upper(), for_update=True)
    if course is None:
        raise AppException(404, "Mata kuliah tidak ditemukan. Pilih mata kuliah dari Peta CPL.")
    if "mapping_status" in changes:
        mapping_status = changes["mapping_status"]
        if mapping_status is None:
            raise AppException(422, "Pilih status pemetaan ESTIMASI atau RESMI.")
        if mapping_status == "RESMI" and (issue := mapping_approval_issue(db, course)):
            raise AppException(422, issue)
        course.mapping_status = mapping_status
    if "semester_ke" in changes:
        course.semester_ke = changes["semester_ke"]
    if "sks" in changes:
        course.sks = changes["sks"]
    db.commit()
    return {"code": course.code, "name": course.name, "semester_ke": course.semester_ke, "sks": course.sks,
            "mapping_status": course.mapping_status}
