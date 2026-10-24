"""Load the 8 synthetic Pemrograman Web workbooks. Idempotent per course + semester + class.

Angkatan comes from dummy_nilai_long.csv. NIM digits on these rows are outside 2015–2035.
"""

import csv
import re
from pathlib import Path

from app.controllers.simkur import simkur_controller
from app.core.database import SessionLocal
from app.services.simkur_import import run_simkur_import, suggested_weights

SAMPLES = Path(__file__).resolve().parents[2] / ".docs" / "data-samples"
WORKBOOKS = SAMPLES / "nilai_kelas_SI2514024_dummy_8file"
_NAME = re.compile(r"(\d{4})-(\d{4})-(\d)_kelas-([A-Za-z])")


def _semester(name: str) -> tuple[str, str]:
    match = _NAME.search(name)
    if match is None:
        raise SystemExit(f"workbook name has no semester/class: {name}")
    term = "Ganjil" if match.group(3) == "1" else "Genap"
    return f"{term} {match.group(1)}/{match.group(2)}", match.group(4)


def _apply_angkatan(db) -> int:
    path = SAMPLES / "dummy_nilai_long.csv"
    years: dict[str, int] = {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            years[row["nim"]] = int(row["angkatan"])
    students = simkur_controller.get_students_by_nim(db, list(years))
    updated = 0
    for nim, year in years.items():
        student = students.get(nim)
        if student is None:
            continue
        student.angkatan = year
        updated += 1
    db.commit()
    return updated


def load() -> None:
    files = sorted(WORKBOOKS.glob("nilai_kelas__SI2514024_*_kelas-*.xlsx"))
    if len(files) != 8:
        raise SystemExit(f"expected 8 workbooks in {WORKBOOKS}, found {len(files)}")
    db = SessionLocal()
    try:
        for path in files:
            semester, section = _semester(path.name)
            raw = path.read_bytes()
            run_simkur_import(
                db,
                raw,
                path.name,
                semester,
                "SI2514024",
                section,
                None,
                weights=suggested_weights(raw),
                angkatan=2024,
            )
        updated = _apply_angkatan(db)
    finally:
        db.close()
    print(f"loaded {len(files)} dummy batches, angkatan rows touched {updated}")


if __name__ == "__main__":
    load()
