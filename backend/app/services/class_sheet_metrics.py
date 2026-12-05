"""Metrics for one class workbook (Nilai Mahasiswa, Bentuk Penilaian, Kategori Nilai)."""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path
from statistics import median

import openpyxl

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.services.cpl_aggregate import resolve_component_weight
from app.services.cpl_metrics import _batches

_META = re.compile(
    r"RPS:\s*(?P<nama>.+?)\s*-\s*(?P<kode>\S+)\s*\|\s*Kelas:\s*(?P<kelas>.+)"
)
_WEIGHT = re.compile(r"\s*\(\d+(?:[.,]\d+)?%\)\s*$")
_FAIL = {"D", "E"}


def build(path: Path | str) -> dict:
    book = openpyxl.load_workbook(path, data_only=True)
    try:
        nilai = _rows(book["Nilai Mahasiswa"])
        bentuk = _rows(book["Bentuk Penilaian"])
        kategori = _rows(book["Kategori Nilai"])
    finally:
        book.close()

    meta = _meta(nilai[0][0])
    components = _components(nilai[1], nilai[2])
    bentuk_cols = _weighted_columns(bentuk[1], bentuk[2])
    kategori_cols = _weighted_columns(kategori[1], kategori[2])
    bentuk_by_nim = _by_nim(bentuk, len(bentuk_cols))
    kategori_by_nim = _by_nim(kategori, len(kategori_cols))

    students = []
    sheet_totals: list[float] = []
    bentuk_totals: list[float] = []
    for row in nilai[3:]:
        nim = _code(row[1] if len(row) > 1 else None)
        if nim is None:
            continue
        scores = [_num(_at(row, index)) for index in range(3, 3 + len(components))]
        sheet_total = _num(_at(row, 3 + len(components)))
        letter = str(_at(row, 4 + len(components)) or "").strip()
        bentuk_row = bentuk_by_nim.get(nim)
        kategori_row = kategori_by_nim.get(nim)
        bentuk_total = bentuk_row["total"] if bentuk_row else None
        if sheet_total is not None:
            sheet_totals.append(sheet_total)
        if bentuk_total is not None:
            bentuk_totals.append(bentuk_total)
        students.append(
            {
                "nim": nim,
                "name": str(row[2] or "").strip(),
                "letter": letter,
                "total_sheet1": _round(sheet_total, 2),
                "total_bentuk": _round(bentuk_total, 2),
                "components": scores,
                "bentuk": bentuk_row["scores"] if bentuk_row else [None] * len(bentuk_cols),
                "kategori": kategori_row["scores"] if kategori_row else [None] * len(kategori_cols),
            }
        )

    for index, column in enumerate(components):
        column["class_mean"] = _round(_avg([row["components"][index] for row in students]), 1)
    for index, column in enumerate(bentuk_cols):
        average = _avg([row["bentuk"][index] for row in students])
        column["class_mean"] = _round(average, 2)
        column["pct"] = _round(average / column["weight"] * 100, 1)
    for index, column in enumerate(kategori_cols):
        average = _avg([row["kategori"][index] for row in students])
        column["class_mean"] = _round(average, 2)
        column["pct"] = _round(average / column["weight"] * 100, 1)

    letters = Counter(row["letter"] for row in students)
    n = len(students)
    high = sum(letters[grade] for grade in ("A", "AB"))
    passed = sum(count for grade, count in letters.items() if grade not in _FAIL)
    ranked = sorted(bentuk_cols, key=lambda column: column["pct"])
    return {
        "meta": meta,
        "components": components,
        "bentuk": bentuk_cols,
        "kategori": kategori_cols,
        "kpis": {
            "n": n,
            "letters": dict(letters),
            "lulus_pct": _round(passed / n * 100, 1),
            "high_letter_n": high,
            "high_letter_pct": _round(high / n * 100, 1),
            "weighted_mean": _round(_avg(bentuk_totals), 2),
            "weighted_median": _round(median(bentuk_totals), 2),
            "sheet1_mean": _round(_avg(sheet_totals), 2),
            "components_below_70": sum(column["class_mean"] < 70 for column in components),
            "component_count": len(components),
            "bentuk_high": {"label": ranked[-1]["label"], "pct": ranked[-1]["pct"]},
            "bentuk_low": {"label": ranked[0]["label"], "pct": ranked[0]["pct"]},
            "low_score_students": sum(
                any(score is not None and score <= 25 for score in row["components"])
                for row in students
            ),
        },
        "students": students,
    }


def _rows(sheet) -> list[tuple]:
    return list(sheet.iter_rows(values_only=True))


def _meta(cell: object) -> dict[str, str]:
    match = _META.search(str(cell or ""))
    if match is None:
        raise ValueError(f"unreadable class header: {cell!r}")
    return {
        "nama_mk": match.group("nama").strip(),
        "kode_mk": match.group("kode").strip(),
        "kelas": match.group("kelas").strip(),
    }


def _components(labels: tuple, keys: tuple) -> list[dict]:
    columns = []
    for index in range(3, len(labels) - 2):
        parts = _lines(labels[index])
        columns.append(
            {
                "id": _code(keys[index]),
                "week": parts[0] if parts else "",
                "weight": float(parts[1]) if len(parts) > 1 else 0.0,
                "label": " ".join(parts[2:]) if len(parts) > 2 else (parts[0] if parts else ""),
            }
        )
    return columns


def _weighted_columns(labels: tuple, keys: tuple) -> list[dict]:
    columns = []
    for index in range(3, len(labels) - 1):
        columns.append(
            {
                "label": _WEIGHT.sub("", _lines(labels[index])[0]).strip(),
                "weight": float(keys[index]),
            }
        )
    return columns


def _by_nim(rows: list[tuple], score_count: int) -> dict[str, dict]:
    found = {}
    for row in rows[3:]:
        nim = _code(row[1] if len(row) > 1 else None)
        if nim is None:
            continue
        found[nim] = {
            "scores": [_num(_at(row, 3 + index)) for index in range(score_count)],
            "total": _num(_at(row, 3 + score_count)),
        }
    return found


def _lines(cell: object) -> list[str]:
    return [part.strip() for part in str(cell or "").splitlines() if part.strip()]


def _at(row: tuple, index: int):
    return row[index] if index < len(row) else None


def _num(value: object) -> float | None:
    if value is None or value == "":
        return None
    return float(value)


def _code(value: object) -> str | None:
    number = _num(value)
    if number is None:
        return None
    return str(int(number)) if number.is_integer() else str(number)


def _avg(values: list[float | None]) -> float:
    present = [value for value in values if value is not None]
    if not present:
        raise ValueError("no scores to average")
    return sum(present) / len(present)


def _round(value: float | None, digits: int) -> float | None:
    if value is None:
        return None
    return round(value, digits)


def from_import(db, course_code: str, semester: str | None, class_section: str | None) -> dict | None:
    """Class sheet from an imported batch. Letters, bentuk and kategori are not stored at import."""
    batches = sorted(_batches(db, course_code, semester, class_section), key=lambda b: b.class_section or "")
    if not batches:
        return None
    batch = batches[0]
    course = curriculum_controller.get_course_by_code(db, batch.course_code)
    rows = simkur_controller.class_sheet_rows(db, batch.id)
    codes: dict[str, dict] = {}
    by_nim: dict[str, dict] = {}
    for nim, name, code, label, weight, score in rows:
        codes.setdefault(code, {"id": code, "week": "", "label": label or code,
                                "weight": resolve_component_weight(batch.component_weights, code, weight)})
        by_nim.setdefault(nim, {"nim": nim, "name": name or nim, "scores": {}})["scores"][code] = (
            None if score is None else float(score)
        )
    components = sorted(codes.values(), key=lambda c: c["id"])
    students = []
    for entry in sorted(by_nim.values(), key=lambda e: e["nim"]):
        values = [entry["scores"].get(c["id"]) for c in components]
        pairs = [(v, c["weight"]) for v, c in zip(values, components) if v is not None and c["weight"]]
        total_w = sum(w for _, w in pairs)
        total = sum(v * w for v, w in pairs) / total_w if total_w else None
        students.append({"nim": entry["nim"], "name": entry["name"], "components": values,
                         "total": _round(total, 2) if total is not None else None})
    for index, column in enumerate(components):
        present = [s["components"][index] for s in students if s["components"][index] is not None]
        column["class_mean"] = _round(_avg(present), 1) if present else None
    totals = [s["total"] for s in students if s["total"] is not None]
    return {
        "meta": {"nama_mk": course.name if course else batch.course_code, "kode_mk": batch.course_code,
                 "kelas": batch.class_section or "-", "semester": batch.semester,
                 "batch_id": str(batch.id), "imported_at": batch.created_at.isoformat() if batch.created_at else None,
                 "mapping_status": course.mapping_status if course else None},
        "components": components,
        "kpis": {
            "n": len(students),
            "weighted_mean": _round(_avg(totals), 2) if totals else None,
            "weighted_median": _round(median(totals), 2) if totals else None,
            "components_below_70": sum(1 for c in components if c["class_mean"] is not None and c["class_mean"] < 70),
            "component_count": len(components),
            "low_score_students": sum(1 for s in students if any(v is not None and v <= 25 for v in s["components"])),
        },
        "students": students,
    }
