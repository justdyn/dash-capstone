"""Class-sheet fixture checks. Expected numbers are the PRD, not a replay of the formula."""

from pathlib import Path

from app.services.class_sheet_metrics import build

XLSX = Path(__file__).resolve().parents[2] / ".docs" / "data-samples" / "nilai_kelas__test2.xlsx"


def test_sample_workbook_matches_prd_literals():
    data = build(XLSX)
    kpis = data["kpis"]
    assert kpis["n"] == 38
    assert kpis["letters"] == {"A": 15, "AB": 20, "B": 2, "BC": 1}
    assert kpis["lulus_pct"] == 100.0
    assert kpis["high_letter_n"] == 35
    assert kpis["weighted_mean"] == 82.51
    assert kpis["weighted_median"] == 85.96
    assert kpis["sheet1_mean"] == 82.13
    assert kpis["components_below_70"] == 3

    bentuk = {row["label"]: row["pct"] for row in data["bentuk"]}
    assert bentuk["Presentasi"] == 90.2
    assert bentuk["Ujian Tulis"] == 76.9

    below = sorted(row["class_mean"] for row in data["components"] if row["class_mean"] < 70)
    assert below == [48.4, 50.8, 66.8]
    assert len(data["students"]) == 38
    assert len(data["components"]) == 19
