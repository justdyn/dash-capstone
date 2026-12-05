"""Sim Kur workbook seeder for import testing.

Two modes:

  fill      Fill empty score cells of a real Sim Kur export (sheet `Nilai Mahasiswa`,
            component columns only) with realistic integer scores. Formulas, labels and
            the other sheets are left untouched.

  generate  Build the synthetic "Dosen A-G" templates (same 3-row header layout as a
            real export) used by `tests/test_simkur_multi_template.py`.

Scores: per student `base = gauss(76, 9)`, per cell `gauss(base, 8)`, clamped to 30-100.
Same `--seed` => identical output.

Examples (run from `backend/`):

  python -m scripts.seed_simkur_templates fill ../tmp/simkur-samples/nilai_kelas__SI2514011_2026-12-04.xlsx \
      --out tests/fixtures/simkur/dmjk_SI2514011_C.xlsx --seed 7
  python -m scripts.seed_simkur_templates generate --out-dir tests/fixtures/simkur --seed 42
"""

from __future__ import annotations

import argparse
import random
from dataclasses import dataclass, field
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.utils import get_column_letter

SHEET = "Nilai Mahasiswa"
FIRST_DATA_ROW = 4
SCORE_MIN, SCORE_MAX = 30, 100


def _score(rng: random.Random, base: float) -> int:
    return int(max(SCORE_MIN, min(SCORE_MAX, round(rng.gauss(base, 8)))))


def _component_columns(ws) -> list[int]:
    """Columns whose row-3 machine key is a Sim Kur component id (numeric)."""
    cols = []
    for col in range(1, ws.max_column + 1):
        key = ws.cell(3, col).value
        if isinstance(key, bool):
            continue
        if isinstance(key, (int, float)) or (isinstance(key, str) and key.strip().isdigit()):
            cols.append(col)
    return cols


def fill_workbook(
    src: Path,
    out: Path,
    seed: int = 42,
    blank_rate: float = 0.0,
    zero_rate: float = 0.0,
    overwrite: bool = False,
) -> int:
    """Fill score cells; returns the number of student rows filled."""
    rng = random.Random(seed)
    wb = load_workbook(src)
    ws = wb[SHEET]
    cols = _component_columns(ws)
    nim_col = next(
        (c for c in range(1, ws.max_column + 1) if str(ws.cell(3, c).value).lower() == "nim"),
        2,
    )
    filled = 0
    for row in range(FIRST_DATA_ROW, ws.max_row + 1):
        if ws.cell(row, nim_col).value in (None, ""):
            continue
        base = rng.gauss(76, 9)
        for col in cols:
            cell = ws.cell(row, col)
            if cell.value not in (None, "") and not overwrite:
                continue
            roll = rng.random()
            if roll < blank_rate:
                cell.value = None
            elif roll < blank_rate + zero_rate:
                cell.value = 0
            else:
                cell.value = _score(rng, base)
        filled += 1
    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)
    return filled


# ---------------------------------------------------------------- synthetic templates


@dataclass
class TemplateSpec:
    slug: str
    course_name: str
    course_code: str
    kelas: str
    components: list[tuple[str, str, float]]  # (week range, name, weight)
    students: int = 30
    nim_style: str = "int"  # int | text0 | float
    float_cells: bool = False
    blank_rate: float = 0.0
    weight_label_style: str = "dot"  # dot | comma
    week_prefix: bool = True
    first_id: int = 90000
    expect: str = "ok"
    notes: str = ""
    categories: list[tuple[str, list[int]]] = field(default_factory=list)


NAMES = [
    "Ani Lestari", "Budi Santoso", "Citra Dewi", "Dimas Prakoso", "Eka Putri", "Fajar Nugraha",
    "Gita Sari", "Hendra Wijaya", "Intan Permata", "Joko Susilo", "Kartika Ayu", "Lukman Hakim",
    "Maya Anggraini", "Nanda Pratama", "Oki Setiawan", "Putri Rahma", "Qori Amalia",
    "Rizky Ramadhan", "Sinta Maharani", "Teguh Prasetyo", "Umi Kalsum", "Vina Melati",
    "Wahyu Hidayat", "Xaverius Tan", "Yuni Kartika", "Zainal Arifin",
]
ODD_NAMES = ["Ni'mah Az-Zahra", "Jean-Pierre O'Neil", "Siti Nur'aini", "Al-Fatih Rahman"]


def _weeks(n: int) -> list[str]:
    spans = ["1-3", "4-7", "8", "9-12", "13-16"]
    return [spans[min(i * len(spans) // n, len(spans) - 1)] for i in range(n)]


def build_specs() -> list[TemplateSpec]:
    b_weights = [1.25, 3.75] * 12 + [2.5, 2.5]  # 26 components, sum 65 -> pad below
    b_weights = [round(w * 100 / sum(b_weights), 4) for w in b_weights]
    # keep 2 decimals and make the last one absorb rounding so the sum is exactly 100
    b_weights = [round(w, 2) for w in b_weights]
    b_weights[-1] = round(100 - sum(b_weights[:-1]), 2)
    b_names = [f"Latihan {i + 1}" for i in range(len(b_weights))]
    return [
        TemplateSpec(
            "dosen_a", "Statistika Bisnis", "SI2511001", "A",
            [("1-7", "Tugas Besar", 20), ("8", "UTS", 40), ("16", "UAS", 40)],
            students=28, first_id=91000,
            notes="few components, large weights",
            categories=[("Tugas\n(20%)", [0]), ("Tes / Ujian\n(80%)", [1, 2])],
        ),
        TemplateSpec(
            "dosen_b", "Basis Data Lanjut", "SI2512002", "B",
            list(zip(_weeks(len(b_weights)), b_names, b_weights)),
            students=32, first_id=92000,
            notes="26 components, small decimal weights",
        ),
        TemplateSpec(
            "dosen_c", "Etika Profesi", "SI2513003", "C",
            [("1-4", "Esai Refleksi", 15), ("5-7", "Studi Kasus", 25), ("8", "UTS", 25),
             ("9-16", "Presentasi Kelompok", 35)],
            students=24, nim_style="text0", first_id=93000,
            notes="leading-zero text NIMs, names with apostrophes/hyphens",
        ),
        TemplateSpec(
            "dosen_d", "Interaksi Manusia dan Komputer", "SI2514004", "A",
            [("1-3", "Kuis 1", 10), ("4-7", "Prototipe Lo-Fi", 20), ("8", "UTS", 25),
             ("9-12", "Usability Testing", 20), ("13-16", "UAS", 25)],
            students=30, nim_style="float", float_cells=True, first_id=94000,
            notes="NIM, ids and scores stored as floats (like the AI-made file)",
        ),
        TemplateSpec(
            "dosen_e", "Sistem Informasi Manajemen", "SI2515005", "B",
            [("1-3", "Tugas 1", 10), ("4-7", "Tugas 2", 10), ("8", "UTS", 30),
             ("9-12", "Proyek", 20), ("13-16", "UAS", 30)],
            students=30, blank_rate=0.1, first_id=95000,
            notes="about 10% blank score cells",
        ),
        TemplateSpec(
            "dosen_f", "Manajemen Proyek TI", "SI2516006", "A",
            [("1-3", "Rencana Proyek", 12.5), ("4-7", "WBS dan Jadwal", 12.5), ("8", "UTS", 25),
             ("9-12", "Laporan Kemajuan", 25), ("13-16", "UAS", 25)],
            students=26, weight_label_style="comma", week_prefix=False, first_id=96000,
            notes="labels without 'Minggu' prefix, comma decimals (12,5)",
        ),
        TemplateSpec(
            "dosen_g", "Kewirausahaan Digital", "SI2517007", "C",
            [("1-4", "Business Model Canvas", 20), ("5-8", "UTS", 30), ("9-12", "Pitch Deck", 15),
             ("13-16", "UAS", 30)],
            students=25, first_id=97000, expect="warning",
            notes="header weights sum to 95",
        ),
    ]


def _nim(spec: TemplateSpec, i: int):
    if spec.nim_style == "text0":
        return f"0423{1000 + i:04d}"
    nim = 10240000 + spec.first_id % 1000 * 10 + i + 1
    return float(nim) if spec.nim_style == "float" else nim


def generate_template(spec: TemplateSpec, out_dir: Path, seed: int = 42) -> Path:
    rng = random.Random(f"{seed}-{spec.slug}")
    wb = Workbook()
    ws = wb.active
    ws.title = SHEET
    n = len(spec.components)
    ws.cell(1, 1, f"RPS: {spec.course_name} - {spec.course_code} | Kelas: {spec.kelas}")

    labels = ["No", "NIM", "Nama Mahasiswa"]
    keys: list = ["no", "nim", "nama_mahasiswa"]
    for i, (weeks, name, weight) in enumerate(spec.components):
        w = f"{weight:.2f}"
        if spec.weight_label_style == "comma":
            w = w.replace(".", ",")
        head = f"Minggu {weeks}" if spec.week_prefix else f"Pekan {weeks}"
        labels.append(f"{head}\n{w}\n{name}" if spec.week_prefix else f"{name}\n{w}")
        cid = spec.first_id + i
        keys.append(float(cid) if spec.float_cells else cid)
    labels += ["Total", "Nilai Huruf"]
    keys += ["total", "nilai_huruf"]
    for col, (label, key) in enumerate(zip(labels, keys), start=1):
        ws.cell(2, col, label)
        ws.cell(3, col, key)

    names = list(NAMES)
    if spec.nim_style == "text0":
        names = ODD_NAMES + names
    for i in range(spec.students):
        row = FIRST_DATA_ROW + i
        ws.cell(row, 1, float(i + 1) if spec.float_cells else i + 1)
        ws.cell(row, 2, _nim(spec, i))
        ws.cell(row, 3, names[i % len(names)] + ("" if i < len(names) else f" {i}"))
        base = rng.gauss(76, 9)
        for j in range(n):
            col = 4 + j
            if spec.blank_rate and rng.random() < spec.blank_rate:
                continue
            score = _score(rng, base)
            ws.cell(row, col, float(score) if spec.float_cells else score)
        terms = ",".join(
            f"{get_column_letter(4 + j)}{row}*{w:.2f}/100"
            for j, (_, _, w) in enumerate(spec.components)
        )
        ws.cell(row, 4 + n, f"=SUM({terms})")
        ws.cell(row, 5 + n, "-")

    if spec.categories:
        cat = wb.create_sheet("Kategori Nilai")
        cat.cell(1, 1, ws.cell(1, 1).value)
        for col, (label, key) in enumerate(
            zip(["No", "NIM", "Nama Mahasiswa"], ["no", "nim", "nama_mahasiswa"]), start=1
        ):
            cat.cell(2, col, label)
            cat.cell(3, col, key)
        for k, (label, members) in enumerate(spec.categories):
            col = 4 + k
            cat.cell(2, col, label)
            cat.cell(3, col, float(label.split("(")[1].rstrip("%)")))
            terms = ",".join(
                f"'{SHEET}'!{get_column_letter(4 + m)}4*{spec.components[m][2]:.2f}/100"
                for m in members
            )
            cat.cell(4, col, f"=SUM({terms})")

    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"{spec.slug}_{spec.course_code}_{spec.kelas}.xlsx"
    wb.save(path)
    return path


def manifest_entry(spec: TemplateSpec, path: Path) -> dict:
    return {
        "file": path.name,
        "course_code": spec.course_code,
        "class_section": spec.kelas,
        "student_count": spec.students,
        "weight_sum": round(sum(w for _, _, w in spec.components), 4),
        "components": [
            {"simkur_code": str(spec.first_id + i), "weight": float(w)}
            for i, (_, _, w) in enumerate(spec.components)
        ],
        "expect": spec.expect,
        "notes": spec.notes,
    }


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = parser.add_subparsers(dest="mode", required=True)

    p_fill = sub.add_parser("fill", help="fill empty score cells of a real export")
    p_fill.add_argument("src", type=Path)
    p_fill.add_argument("--out", type=Path, required=True)
    p_fill.add_argument("--seed", type=int, default=42)
    p_fill.add_argument("--blank-rate", type=float, default=0.0, help="share of blank cells")
    p_fill.add_argument("--zero-rate", type=float, default=0.0, help="share of 0 scores")
    p_fill.add_argument("--overwrite", action="store_true", help="replace existing scores")

    p_gen = sub.add_parser("generate", help="build synthetic Dosen A-G templates")
    p_gen.add_argument("--out-dir", type=Path, required=True)
    p_gen.add_argument("--seed", type=int, default=42)

    args = parser.parse_args(argv)
    if args.mode == "fill":
        n = fill_workbook(
            args.src, args.out, args.seed, args.blank_rate, args.zero_rate, args.overwrite
        )
        print(f"filled {n} students -> {args.out}")
    else:
        for spec in build_specs():
            print(generate_template(spec, args.out_dir, args.seed))


if __name__ == "__main__":
    main()
