"""Merge the six local course mapping workbooks into the sidang demo file."""

import sys
from io import BytesIO
from pathlib import Path

from openpyxl import load_workbook

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
sys.path.insert(0, str(BACKEND))

from app.services.curriculum_mapping_import import mapping_template

COURSES = [
    ("SI201401", "Matematika Diskrit", 2),
    ("SI201410", "Pemrograman Berorientasi Objek", 3),
    ("SI201412", "Pemrograman Web", 4),
    ("SI201414", "Desain dan Manajemen Jaringan Komputer", 5),
    ("SI2514027", "Komputasi Awan", 6),
    ("SI2515055", "Kapita Selekta AI Engineering", 7),
]
SOURCE = ROOT / ".docs" / "demo" / "pemetaan-6-mk"
OUTPUT = ROOT / ".docs" / "demo" / "pemetaan-prodi-SI-DEMO.xlsx"


def build_demo_workbook(output_path: Path = OUTPUT) -> Path:
    result = load_workbook(BytesIO(mapping_template()))
    result["MataKuliah"].delete_rows(2, result["MataKuliah"].max_row)
    for code, name, semester in COURSES:
        result["MataKuliah"].append([code, name, semester, 3])
    for sheet in ("CPMK", "SubCPMK", "Komponen"):
        result[sheet].delete_rows(2, result[sheet].max_row)

    for index, (code, name, semester) in enumerate(COURSES):
        source_path = next(SOURCE.glob(f"pemetaan-{code}-*.xlsx"))
        source = load_workbook(source_path, data_only=True, read_only=True)
        if index == 0 and "CPL" in source.sheetnames:
            for row in source["CPL"].iter_rows(min_row=2, values_only=True):
                if any(value not in (None, "") for value in row):
                    result["CPL"].append(list(row))
        for sheet in ("CPMK", "SubCPMK", "Komponen"):
            headers = [str(value or "").strip() for value in next(source[sheet].iter_rows(min_row=1, max_row=1, values_only=True))]
            for values in source[sheet].iter_rows(min_row=2, values_only=True):
                row = dict(zip(headers, values))
                if not any(value not in (None, "") for value in row.values()):
                    continue
                result[sheet].append([code, *(row.get(key) for key in headers)])
        source.close()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.save(output_path)
    return output_path


if __name__ == "__main__":
    path = build_demo_workbook()
    workbook = load_workbook(path, data_only=True, read_only=True)
    print(path)
    cpmk_count = len({(row[0], row[1]) for row in workbook["CPMK"].iter_rows(min_row=2, values_only=True) if row[0] and row[1]})
    print(f"{len(COURSES)} courses; CPL={workbook['CPL'].max_row - 1}; CPMK={cpmk_count}; sub-CPMK={workbook['SubCPMK'].max_row - 1}; components={workbook['Komponen'].max_row - 1}")
