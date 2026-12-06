"""Accreditation draft export."""

import csv
import io
from datetime import datetime, timezone

from openpyxl import Workbook
from sqlalchemy.orm import Session

from app.exceptions import AppException
from app.services.cpl_aggregate import FORMULA_VERSION
from app.services.cpl_metrics import get_metrics

DRAFT = "DRAFT — kolom belum diverifikasi terhadap instrumen LAM INFOKOM"
HEADERS = [
    "Kode CPL",
    "Deskripsi",
    "MK pendukung",
    "Semester",
    "n mhs",
    "Rata skor",
    "% ≥ skor_min",
    "skor_min",
    "proporsi_min",
    "Status",
]
REFUSAL = "Tidak ada data CPL terukur untuk cakupan yang dipilih."


def _rows(db: Session, course_code: str, semesters: list[str], cpl_codes: list[str]) -> tuple[list[list], dict]:
    scopes = semesters or [None]
    table = []
    params = None
    mapping_status = None
    measured: set[str] = set()
    for semester in scopes:
        try:
            body = get_metrics(db, course_code, semester=semester)
        except AppException as exc:
            if exc.status_code != 404:
                raise
            raise AppException(404, "Mata kuliah tidak ditemukan.") from exc
        params = body["params"]
        mapping_status = body["mapping_status"]
        label = semester or "terbaru"
        for unit in body["units"]:
            if unit["level"] != "cpl":
                continue
            if unit["n"] == 0:
                continue
            measured.add(unit["code"])
            if cpl_codes and unit["code"] not in cpl_codes:
                continue
            table.append(
                [
                    unit["code"],
                    unit["title"],
                    course_code.upper(),
                    label,
                    unit["n"],
                    unit["rata_skor"],
                    unit["pct_capai"],
                    params["skor_min"],
                    params["proporsi_min"],
                    unit["status"],
                ]
            )
    unknown = sorted(set(cpl_codes) - measured)
    if unknown:
        raise AppException(422, "Kode CPL tidak terukur pada mata kuliah ini: " + ", ".join(unknown))
    return table, {"params": params, "mapping_status": mapping_status}


def _notes(meta: dict) -> list[list]:
    params = meta["params"] or {}
    return [
        ["skor_min", params.get("skor_min")],
        ["proporsi_min", params.get("proporsi_min")],
        ["is_official", params.get("is_official")],
        ["mapping_status", meta.get("mapping_status")],
        ["formula_version", FORMULA_VERSION],
        ["generated_at", datetime.now(timezone.utc).isoformat()],
        ["asumsi", "LAM INFOKOM 2.0 (2025) tidak punya tabel % ketercapaian CPL. Angka ini bukti evaluasi untuk LED C.2 butir 2.3.B; Tabel 2.B.3 LKPS adalah tabel pemetaan (lihat Peta Pemenuhan CPL). Kolom ini draf."],
    ]


def build_export(db: Session, course_code: str, semesters: list[str], cpl_codes: list[str], fmt: str) -> tuple[bytes, str, str]:
    if fmt not in {"csv", "xlsx"}:
        raise AppException(422, "format must be csv or xlsx")
    table, meta = _rows(db, course_code, semesters, cpl_codes)
    if not table:
        raise AppException(422, REFUSAL)
    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([DRAFT])
        writer.writerow(HEADERS)
        writer.writerows(table)
        writer.writerow([])
        writer.writerows(_notes(meta))
        payload = buf.getvalue().encode("utf-8-sig")
        media = "text/csv"
        name = f"{course_code.upper()}-cpl.csv"
    else:
        book = Workbook()
        sheet = book.active
        sheet.title = "DRAFT"
        sheet.append([DRAFT])
        sheet.append(HEADERS)
        for row in table:
            sheet.append(row)
        notes = book.create_sheet("Parameter & Catatan")
        for row in _notes(meta):
            notes.append(row)
        raw = io.BytesIO()
        book.save(raw)
        payload = raw.getvalue()
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        name = f"{course_code.upper()}-cpl.xlsx"
    return payload, media, name
