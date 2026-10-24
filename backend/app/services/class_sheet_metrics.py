"""Metrics for one class workbook (Nilai Mahasiswa, Bentuk Penilaian, Kategori Nilai)."""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path
from statistics import median

import openpyxl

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
