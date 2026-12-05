"""Program-level (cross-course) CPL rollup. Contract: .docs/prd/references/cpl-program-aggregation-v1.md."""

from __future__ import annotations

from collections import defaultdict

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.services.cpl_metrics import (
    _batches,
    _link_map,
    _rollup,
    _score_rows,
    _threshold_params,
    compute_unit_metrics,
)

PROGRAM_FORMULA_VERSION = "cpl-program-v1"


def combine_student_scores(per_course: dict[str, dict[str, float]], weights: dict[str, int | None]) -> tuple[dict[str, float], str]:
    """per_course: course_code -> {nim: CPL score}. SKS weights only when every contributor has SKS."""
    use_sks = all(weights.get(code) for code in per_course)
    sums: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0])
    for code, scores in per_course.items():
        w = float(weights[code]) if use_sks else 1.0
        for nim, score in scores.items():
            sums[nim][0] += w * score
            sums[nim][1] += w
    return {nim: total / wsum for nim, (total, wsum) in sums.items() if wsum}, ("sks" if use_sks else "equal")


def _course_cpl_scores(db: Session, course, semester: str | None, angkatan: int | None):
    """Per-student CPL scores for one course: ({cpl_code: {nim: score}}, cpl_titles, has_mapping)."""
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    link_by_cpmk, titles = _link_map(db, cpmk_ids)
    if not link_by_cpmk:
        return {}, titles, False
    batches = _batches(db, course.code, semester, None)
    rolled = _rollup(_score_rows(db, [b.id for b in batches], angkatan), link_by_cpmk)
    by_cpl: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
    for key, scores in rolled["cpl_scores"].items():
        for code, score in scores.items():
            by_cpl[code][key[1]].append(score)
    # A student in two class sections of one course (rare) gets their mean.
    return {code: {nim: sum(v) / len(v) for nim, v in nims.items()} for code, nims in by_cpl.items()}, titles, True


def get_program(db: Session, semester=None, angkatan=None, skor_min=None, proporsi_min=None) -> dict:
    params = _threshold_params(db, skor_min, proporsi_min)
    per_cpl: dict[str, dict[str, dict[str, float]]] = defaultdict(dict)
    titles: dict[str, str] = {}
    courses: dict[str, object] = {}
    excluded = []
    for code in simkur_controller.imported_course_codes(db, semester):
        course = curriculum_controller.get_course_by_code(db, code)
        if course is None:
            continue
        scores, course_titles, mapped = _course_cpl_scores(db, course, semester, angkatan)
        if not mapped:
            excluded.append({"course_code": code, "course_name": course.name, "reason": "Belum ada pemetaan CPMK"})
            continue
        titles.update(course_titles)
        for cpl_code, by_nim in scores.items():
            if by_nim:
                per_cpl[cpl_code][code] = by_nim
                courses[code] = course
    cpls = []
    measured_students: set[str] = set()
    for cpl_code in sorted(per_cpl):
        contributors = per_cpl[cpl_code]
        combined, weighting = combine_student_scores(contributors, {c: courses[c].sks for c in contributors})
        measured_students.update(combined)
        metrics = compute_unit_metrics(list(combined.values()), params["skor_min"], params["proporsi_min"])
        cpls.append({
            "code": cpl_code,
            "title": titles.get(cpl_code, cpl_code),
            "weighting": weighting,
            **metrics,
            "contributors": [
                {"course_code": c, "course_name": courses[c].name, "sks": courses[c].sks,
                 "semester_ke": courses[c].semester_ke, "mapping_status": courses[c].mapping_status,
                 **compute_unit_metrics(list(contributors[c].values()), params["skor_min"], params["proporsi_min"])}
                for c in sorted(contributors)
            ],
        })
    estimasi = sorted({c for c, course in courses.items() if course.mapping_status == "ESTIMASI"})
    warnings = []
    if estimasi:
        warnings.append(f"{len(estimasi)} mata kuliah berstatus ESTIMASI (pemetaan belum resmi): {', '.join(estimasi)}.")
    if excluded:
        warnings.append(f"{len(excluded)} mata kuliah tidak dihitung karena belum ada pemetaan CPMK.")
    return {
        "formula_version": PROGRAM_FORMULA_VERSION,
        "params": params,
        "n_students": len(measured_students),
        "filters": {"semester": semester, "angkatan": angkatan},
        "cpls": cpls,
        "excluded_courses": excluded,
        "warnings": warnings,
    }


def get_program_trend(db: Session, angkatan=None, skor_min=None, proporsi_min=None) -> list[dict]:
    points = []
    for semester, key in simkur_controller.imported_semesters(db):
        result = get_program(db, semester, angkatan, skor_min, proporsi_min)
        for cpl in result["cpls"]:
            points.append({"semester": semester, "semester_key": key, "level": "cpl", "code": cpl["code"], "title": cpl["title"],
                           "n": cpl["n"], "rata_skor": cpl["rata_skor"], "pct_capai": cpl["pct_capai"],
                           "status": cpl["status"], "contributors": cpl["contributors"]})
    return points
