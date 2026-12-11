"""Build the upload-ready SI201401 demo mapping workbook."""

import sys
from io import BytesIO
from pathlib import Path

from openpyxl import load_workbook

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
sys.path.insert(0, str(BACKEND))

from app.services.curriculum_mapping_import import mapping_template
from app.services.simkur_import import parse_simkur_workbook


def build_demo_workbook(nilai_path: Path | None = None, output_path: Path | None = None) -> Path:
    if nilai_path is None:
        samples = ROOT / ".docs" / "data-samples" / "sidang-2026-12"
        candidates = sorted(samples.glob("nilai_kelas__SI201401*.xlsx"))
        nilai_path = candidates[0] if candidates else ROOT / ".docs" / "dummy-data.xlsx"
    output_path = output_path or ROOT / ".docs" / "demo" / "pemetaan-SI201401-matematika-diskrit-DEMO.xlsx"
    parsed = parse_simkur_workbook(nilai_path.read_bytes())
    if parsed["errors"]:
        raise ValueError(f"Berkas nilai tidak valid: {parsed['errors']}")

    workbook = load_workbook(BytesIO(mapping_template()))
    workbook["MataKuliah"].delete_rows(2, workbook["MataKuliah"].max_row)
    workbook["MataKuliah"].append(["SI201401", "Matematika Diskrit", 2, 3])
    cpls = [
        ("CPL-01", "Mampu menerapkan pemikiran logis, kritis, dan sistematis"),
        ("CPL-02", "Mampu memahami konsep matematika dan logika diskrit"),
        ("CPL-03", "Mampu memodelkan masalah sistem informasi secara formal"),
        ("CPL-04", "Mampu menganalisis relasi dan struktur data"),
        ("CPL-05", "Mampu menyelesaikan masalah dengan algoritma yang tepat"),
        ("CPL-06", "Mampu menyampaikan penalaran secara runtut dan bertanggung jawab"),
    ]
    for code, title in cpls:
        workbook["CPL"].append([code, f"[DEMO] {title}", 70])

    cpmk_cpls = {
        "CPMK-1": ["CPL-01", "CPL-02"],
        "CPMK-2": ["CPL-03", "CPL-04"],
        "CPMK-3": ["CPL-05", "CPL-06"],
    }
    titles = {
        "CPMK-1": "Menerapkan logika proposisional dan teknik pembuktian",
        "CPMK-2": "Menganalisis himpunan, relasi, fungsi, dan graf",
        "CPMK-3": "Menyelesaikan persoalan kombinatorika dan rekursi",
    }
    subs = []
    for code, linked_cpls in cpmk_cpls.items():
        for cpl_code in linked_cpls:
            workbook["CPMK"].append(["SI201401", code, f"[DEMO] {titles[code]}", cpl_code, 50])
        for index in (1, 2):
            sub_code = f"SUB-{code[-1]}-{index}"
            subs.append(sub_code)
            workbook["SubCPMK"].append(["SI201401", sub_code, f"[DEMO] Latihan capaian {code[-1]}.{index}", code, 50])

    for index, component in enumerate(parsed["components"]):
        workbook["Komponen"].append([
            "SI201401",
            component["simkur_code"],
            component.get("label") or component["simkur_code"],
            subs[index % len(subs)],
            100,
        ])
    output_path.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(output_path)
    return output_path


if __name__ == "__main__":
    output = build_demo_workbook()
    result = load_workbook(output, read_only=True, data_only=True)
    component_ids = [row[0] for row in result["Komponen"].iter_rows(min_row=2, values_only=True)]
    print(output)
    cpmk_count = len({row[0] for row in result["CPMK"].iter_rows(min_row=2, values_only=True)})
    print(f"CPL: {result['CPL'].max_row - 1}; CPMK: {cpmk_count}; sub-CPMK: {result['SubCPMK'].max_row - 1}; komponen tertaut: {len(component_ids)}")
    print("ID komponen: " + ", ".join(map(str, component_ids)))
