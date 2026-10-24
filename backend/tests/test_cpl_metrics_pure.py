"""Pure v2 metric checks. Expected numbers are the spec, not a replay of the function."""

from app.services.cpl_metrics import (
    compute_unit_metrics,
    histogram_bins,
    rank_contributors,
    sensitivity_rows,
)

SIX = [95, 95, 95, 40, 40, 40]


def test_six_scores_mean_looks_fine_but_status_is_belum():
    metrics = compute_unit_metrics(SIX, 66, 0.75)
    assert metrics == {"n": 6, "rata_skor": 67.5, "pct_capai": 50.0, "status": "BELUM"}


def test_n_below_five_is_n_kecil_and_still_returns_rates():
    metrics = compute_unit_metrics([80, 80, 80, 80], 66, 0.75)
    assert metrics["n"] == 4
    assert metrics["status"] == "N_KECIL"
    assert metrics["pct_capai"] == 100.0
    assert metrics["rata_skor"] == 80.0


def test_null_score_is_excluded_from_n():
    metrics = compute_unit_metrics([66, None, 40], 66, 0.75, min_n=1)
    assert metrics["n"] == 2
    assert metrics["rata_skor"] == 53.0
    assert metrics["pct_capai"] == 50.0


def test_score_equal_to_skor_min_counts_as_achieved():
    metrics = compute_unit_metrics([66, 65.9], 66, 0.75, min_n=1)
    assert metrics["pct_capai"] == 50.0
    assert metrics["status"] == "BELUM"


def test_empty_scores_are_null_not_zero():
    metrics = compute_unit_metrics([], 66, 0.75)
    assert metrics["n"] == 0
    assert metrics["rata_skor"] is None
    assert metrics["pct_capai"] is None


def test_histogram_hidden_when_n_below_min():
    assert histogram_bins([10, 20, 30, 40], min_n=5) == {"bins": [], "n": 4}


def test_histogram_bins_of_ten_and_top_bin_holds_100():
    result = histogram_bins([0, 10, 99, 100], min_n=1)
    counts = [item["count"] for item in result["bins"]]
    assert counts == [1, 1, 0, 0, 0, 0, 0, 0, 0, 2]
    assert result["n"] == 4


def test_sensitivity_cuts_are_the_five_named_thresholds():
    rows = sensitivity_rows(SIX, 0.75)
    assert [row["skor_min"] for row in rows] == [56, 60, 66, 70, 75]
    assert rows[2]["pct_capai"] == 50.0


def test_contributor_gap_uses_effective_weight():
    subs = [
        {
            "level": "sub_cpmk",
            "code": "S1",
            "title": "S1",
            "course_code": "SI",
            "rata_skor": 50,
            "pct_capai": 0,
            "link_w": 1.0,
            "sub_w": 1.0,
            "cpmk_code": "C1",
            "assessments": [],
        },
        {
            "level": "sub_cpmk",
            "code": "S2",
            "title": "S2",
            "course_code": "SI",
            "rata_skor": 80,
            "pct_capai": 100,
            "link_w": 1.0,
            "sub_w": 1.0,
            "cpmk_code": "C1",
            "assessments": [],
        },
    ]
    ranked = rank_contributors(subs, 66, 0.75)
    assert ranked[0]["code"] == "S1"
    assert ranked[0]["effective_weight"] == 0.5
    assert ranked[0]["gap_score"] == 8.0
    assert ranked[1]["gap_score"] == 0.0
