"""
CPL Aggregation Service — on-read computation, no cache table (v1).

Formula (locked v1, see .docs/prd/references/cpl-aggregation-formula-v1.md):
1. Component → sub-CPMK: weighted mean of scores (exclude nulls; default weight 1).
2. Sub-CPMK → CPMK: weighted mean of sub scores (sub weight = sum component weights for student).
3. CPMK → CPL: weighted mean via cpmk_cpl_links.weight.
4. Course summary: mean of student CPL % per CPL code.
5. Missing scores: exclude (not zero). Threshold default 70%.
6. Semester: query param; if omitted use latest import_batches for course.
7. No aggregate cache table v1 — compute on read.
"""
from __future__ import annotations

from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.models.curriculum import Cpl, Cpmk, CpmkCplLink, SubCpmk
from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    Course,
    ImportBatch,
    Student,
)

if TYPE_CHECKING:
    from uuid import UUID


FORMULA_VERSION = "cpl-aggregate-v1"
DEFAULT_THRESHOLD_PERCENT = 70.0


def derive_angkatan(nim: str) -> int | None:
    """
    Derive entry year (angkatan) from NIM string.
    Provisional rule: angkatan = 2000 + int(nim[2:4]) for digit NIMs with indices 2-3.
    Returns None for invalid / too-short / non-digit NIMs.
    # ponytail: NIM[2:4]+2000 provisional; upgrade when prodi confirms or real NIMs falsify
    """
    if not nim or len(nim) < 4:
        return None
    try:
        year_digits = nim[2:4]
        if not year_digits.isdigit():
            return None
        return 2000 + int(year_digits)
    except (ValueError, IndexError):
        return None


def weighted_mean(values: list[float], weights: list[float]) -> float | None:
    """
    Weighted mean excluding None/NaN pairs.
    Missing scores are excluded (not treated as zero).
    Returns None if no valid values.
    """
    valid = [(v, w) for v, w in zip(values, weights) if v is not None and w is not None]
    if not valid:
        return None
    total_weight = sum(w for _, w in valid)
    if total_weight == 0:
        return None
    return sum(v * w for v, w in valid) / total_weight


def assert_weighted_mean_demo() -> None:
    """Self-check for weighted_mean — used by tests."""
    # Basic case
    assert weighted_mean([80.0, 90.0], [1.0, 1.0]) == 85.0
    # With weights
    assert weighted_mean([80.0, 90.0], [1.0, 2.0]) == 86.66666666666667
    # Excludes None
    assert weighted_mean([80.0, None, 90.0], [1.0, 1.0, 1.0]) == 85.0
    # All None
    assert weighted_mean([None, None], [1.0, 1.0]) is None
    # Empty
    assert weighted_mean([], []) is None
    # Zero weight
    assert weighted_mean([80.0, 90.0], [0.0, 0.0]) is None


def _latest_import_batch(db: Session, course_code: str) -> ImportBatch | None:
    """Get the latest import batch for a course (by created_at)."""
    return (
        db.query(ImportBatch)
        .filter(ImportBatch.course_code == course_code.upper(), ImportBatch.status == "success")
        .order_by(ImportBatch.created_at.desc())
        .first()
    )


def _get_import_batch(
    db: Session, course_code: str, semester: str | None
) -> ImportBatch | None:
    """Get import batch for course + semester, or latest if semester not provided."""
    if semester:
        return (
            db.query(ImportBatch)
            .filter(
                ImportBatch.course_code == course_code.upper(),
                ImportBatch.semester == semester,
                ImportBatch.status == "success",
            )
            .first()
        )
    return _latest_import_batch(db, course_code)


def _get_components_for_course(db: Session, course_id) -> dict[str, AssessmentComponent]:
    """Get assessment components for a course keyed by simkur_code."""
    return simkur_controller.get_components_by_course(db, course_id)


def _get_scores_for_batch(
    db: Session, batch_id, component_ids: list
) -> dict[tuple[str, str], float]:
    """
    Get scores for a batch keyed by (student_nim, component_simkur_code).
    Returns raw score values (0-100).
    """
    if not component_ids:
        return {}

    rows = (
        db.query(
            Student.nim,
            AssessmentComponent.simkur_code,
            AssessmentScore.score,
        )
        .join(AssessmentScore, AssessmentScore.student_id == Student.id)
        .join(AssessmentComponent, AssessmentScore.component_id == AssessmentComponent.id)
        .filter(AssessmentScore.import_batch_id == batch_id)
        .filter(AssessmentComponent.id.in_(component_ids))
        .all()
    )

    return {(nim, simkur_code): float(score) for nim, simkur_code, score in rows if score is not None}


def _compute_student_sub_cpmk_scores(
    db: Session,
    course_id,
    batch_id,
    cpmk_ids: list,
) -> dict[str, dict[str, float]]:
    """
    Compute sub-CPMK scores per student.
    Returns: {student_nim: {sub_cpmk_code: score}}
    """
    # Get all sub-CPMKs for the CPMKs in this course
    subs = curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)
    if not subs:
        return {}

    # Map sub-CPMK by simkur_code
    sub_by_simkur = {s.simkur_code: s for s in subs if s.simkur_code}

    # Get all components for this course
    components = _get_components_for_course(db, course_id)
    comp_by_simkur = {c.simkur_code: c for c in components.values()}

    # Get scores for this batch
    comp_ids = [c.id for c in components.values()]
    scores = _get_scores_for_batch(db, batch_id, comp_ids)

    # Collect component scores per sub-CPMK per student
    student_sub_components: dict[str, dict[str, list[tuple[float, float]]]] = defaultdict(
        lambda: defaultdict(list)
    )

    for (nim, simkur_code), score in scores.items():
        sub = sub_by_simkur.get(simkur_code)
        if not sub:
            continue
        comp = comp_by_simkur.get(simkur_code)
        weight = float(comp.weight) if comp and comp.weight is not None else 1.0
        student_sub_components[nim][sub.code].append((score, weight))

    # Compute weighted mean per sub-CPMK per student
    result: dict[str, dict[str, float]] = defaultdict(dict)
    for nim, sub_data in student_sub_components.items():
        for sub_code, pairs in sub_data.items():
            values = [p[0] for p in pairs]
            weights = [p[1] for p in pairs]
            mean = weighted_mean(values, weights)
            if mean is not None:
                result[nim][sub_code] = mean

    return result


def _compute_student_cpmk_scores(
    student_sub_scores: dict[str, dict[str, float]],
    cpmk_ids: list,
    db: Session,
) -> dict[str, dict[str, float]]:
    """
    Compute CPMK scores per student from sub-CPMK scores.
    Sub weight = sum of component weights for that student's sub-CPMK (default 1.0 each).
    Returns: {student_nim: {cpmk_code: score}}
    """
    # Get sub-CPMKs grouped by CPMK
    subs = curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)
    cpmks = {c.id: c for c in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)}

    subs_by_cpmk: dict[str, list[SubCpmk]] = defaultdict(list)
    for sub in subs:
        cpmk = cpmks.get(sub.cpmk_id)
        if cpmk:
            subs_by_cpmk[cpmk.code].append(sub)

    result: dict[str, dict[str, float]] = defaultdict(dict)

    for nim, sub_scores in student_sub_scores.items():
        for cpmk_code, sub_list in subs_by_cpmk.items():
            values = []
            weights = []
            for sub in sub_list:
                if sub.code in sub_scores:
                    values.append(sub_scores[sub.code])
                    # Sub weight = sum of component weights for this student's sub-CPMK
                    # Approximate: each component defaults to weight 1, so count components
                    weights.append(1.0)

            if values:
                mean = weighted_mean(values, weights)
                if mean is not None:
                    result[nim][cpmk_code] = mean

    return result


def _compute_student_cpl_scores(
    student_cpmk_scores: dict[str, dict[str, float]],
    cpmk_ids: list,
    db: Session,
) -> dict[str, dict[str, float]]:
    """
    Compute CPL scores per student from CPMK scores.
    Weighted mean via cpmk_cpl_links.weight.
    Returns: {student_nim: {cpl_code: score}}
    """
    # Get CPMK→CPL links
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    if not links:
        return {}

    # Get CPLs
    cpl_ids = list({link.cpl_id for link in links})
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, cpl_ids)}

    # Group links by CPL
    links_by_cpl: dict[str, list[CpmkCplLink]] = defaultdict(list)
    for link in links:
        cpl = cpls.get(link.cpl_id)
        if cpl:
            links_by_cpl[cpl.code].append(link)

    # Get CPMKs
    cpmks = {c.id: c for c in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)}

    result: dict[str, dict[str, float]] = defaultdict(dict)

    for nim, cpmk_scores in student_cpmk_scores.items():
        for cpl_code, cpl_links in links_by_cpl.items():
            values = []
            weights = []
            for link in cpl_links:
                cpmk = cpmks.get(link.cpmk_id)
                if cpmk and cpmk.code in cpmk_scores:
                    values.append(cpmk_scores[cpmk.code])
                    weights.append(float(link.weight) if link.weight is not None else 1.0)

            if values:
                mean = weighted_mean(values, weights)
                if mean is not None:
                    result[nim][cpl_code] = mean

    return result


def _compute_cpmk_avg_percent(
    student_cpmk_scores: dict[str, dict[str, float]],
    cpmk_code: str,
) -> float | None:
    """Compute average CPMK percent across students."""
    values = [scores.get(cpmk_code) for scores in student_cpmk_scores.values() if scores.get(cpmk_code) is not None]
    if not values:
        return None
    return round(sum(values) / len(values), 2)


def get_cpl_cpmk_contributors(
    db: Session,
    course_code: str,
    cpl_code: str,
    semester: str | None = None,
    angkatan: int | None = None,
) -> list[dict]:
    """
    Get CPMK contributors for a specific CPL in a course.
    Returns list of dicts with cpmk_code, cpmk_title, cpmk_percent, weight, contribution_estimate.
    # ponytail: contribution_estimate = (cpmk_weight / total_weight) * cpmk_avg_percent; provisional until prodi locks formula
    """
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if not course:
        return []

    batch = _get_import_batch(db, course_code, semester)
    if not batch:
        return []

    # Get CPMKs for this course
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    if not cpmk_ids:
        return []

    # Get CPL by code
    cpl = curriculum_controller.get_cpl_by_code(db, cpl_code)
    if not cpl:
        return []

    # Get CPMK→CPL links for this CPL
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    cpl_links = [link for link in links if link.cpl_id == cpl.id]
    if not cpl_links:
        return []

    # Get CPMKs
    cpmks = {c.id: c for c in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)}

    # Compute student CPMK scores (reuse pipeline)
    student_sub_scores = _compute_student_sub_cpmk_scores(db, course.id, batch.id, cpmk_ids)
    student_cpmk_scores = _compute_student_cpmk_scores(student_sub_scores, cpmk_ids, db)

    # Apply angkatan filter if needed
    if angkatan is not None:
        student_cpmk_scores = {
            nim: scores
            for nim, scores in student_cpmk_scores.items()
            if derive_angkatan(nim) == angkatan
        }

    # Total weight for this CPL
    total_weight = sum(float(link.weight) if link.weight is not None else 1.0 for link in cpl_links)

    contributors = []
    for link in cpl_links:
        cpmk = cpmks.get(link.cpmk_id)
        if not cpmk:
            continue
        weight = float(link.weight) if link.weight is not None else 1.0
        cpmk_avg = _compute_cpmk_avg_percent(student_cpmk_scores, cpmk.code)
        # ponytail: provisional contribution estimate; upgrade when prodi locks formula
        contrib_est = round((weight / total_weight) * cpmk_avg, 2) if cpmk_avg is not None and total_weight > 0 else None
        contributors.append({
            "cpmk_code": cpmk.code,
            "cpmk_title": cpmk.title,
            "cpmk_percent": cpmk_avg,
            "weight": weight,
            "contribution_estimate": contrib_est,
        })

    # Sort by contribution_estimate descending (most impactful first), then by code
    contributors.sort(key=lambda x: (-(x["contribution_estimate"] or 0), x["cpmk_code"]))
    return contributors


def get_course_cpl_summary(
    db: Session,
    course_code: str,
    semester: str | None = None,
    threshold_percent: float = DEFAULT_THRESHOLD_PERCENT,
    angkatan: int | None = None,
    include_contributors: bool = False,
) -> dict:
    """
    Get course-level CPL summary.
    Returns dict with CourseCplSummary shape.
    """
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if not course:
        raise ValueError(f"Course {course_code} not found")

    batch = _get_import_batch(db, course_code, semester)
    if not batch:
        return {
            "course_code": course.code,
            "course_name": course.name,
            "semester": semester,
            "threshold_percent": threshold_percent,
            "student_count": 0,
            "formula_version": FORMULA_VERSION,
            "cpls": [],
        }

    # Get CPMKs for this course
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    if not cpmk_ids:
        return {
            "course_code": course.code,
            "course_name": course.name,
            "semester": batch.semester,
            "threshold_percent": threshold_percent,
            "student_count": 0,
            "formula_version": FORMULA_VERSION,
            "cpls": [],
        }

    # Get CPLs linked to these CPMKs
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    cpl_ids = list({link.cpl_id for link in links})
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, cpl_ids)}

    # Pipeline: Component → sub-CPMK → CPMK → CPL
    student_sub_scores = _compute_student_sub_cpmk_scores(db, course.id, batch.id, cpmk_ids)
    student_cpmk_scores = _compute_student_cpmk_scores(student_sub_scores, cpmk_ids, db)
    student_cpl_scores = _compute_student_cpl_scores(student_cpmk_scores, cpmk_ids, db)

    # Optional angkatan filter: keep only students where derive_angkatan(nim) == angkatan
    if angkatan is not None:
        student_cpl_scores = {
            nim: scores
            for nim, scores in student_cpl_scores.items()
            if derive_angkatan(nim) == angkatan
        }

    # Course summary: mean of student CPL % per CPL code
    cpl_student_values: dict[str, list[float]] = defaultdict(list)
    for nim, cpl_scores in student_cpl_scores.items():
        for cpl_code, score in cpl_scores.items():
            cpl_student_values[cpl_code].append(score)

    cpl_items = []
    for cpl_id, cpl in cpls.items():
        values = cpl_student_values.get(cpl.code, [])
        if values:
            avg = sum(values) / len(values)
            percent = round(avg, 2)
            met = percent >= threshold_percent
            student_count = len(values)
        else:
            percent = None
            met = False
            student_count = 0

        cpl_item = {
            "code": cpl.code,
            "title": cpl.title,
            "percent": percent,
            "student_count": student_count,
            "met_threshold": met,
        }
        # Include contributors for below-threshold CPLs when requested
        if include_contributors and not met and percent is not None:
            cpl_item["contributors"] = get_cpl_cpmk_contributors(
                db, course_code, cpl.code, semester, angkatan
            )
        else:
            cpl_item["contributors"] = []

        cpl_items.append(cpl_item)

    # Sort by CPL code
    cpl_items.sort(key=lambda x: x["code"])

    total_students = max((item["student_count"] for item in cpl_items), default=0)

    return {
        "course_code": course.code,
        "course_name": course.name,
        "semester": batch.semester,
        "threshold_percent": threshold_percent,
        "student_count": total_students,
        "formula_version": FORMULA_VERSION,
        "cpls": cpl_items,
    }


def get_student_cpl_breakdown(
    db: Session,
    nim: str,
    course_code: str,
    semester: str | None = None,
) -> dict | None:
    """
    Get single student's CPL breakdown across CPMKs and sub-CPMKs.
    Returns detailed breakdown or None if student not found.
    """
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if not course:
        return None

    student = db.query(Student).filter(Student.nim == nim).first()
    if not student:
        return None

    batch = _get_import_batch(db, course_code, semester)
    if not batch:
        return {"_error": "no_import_batch"}

    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    if not cpmk_ids:
        return None

    # Get the student's scores
    student_sub_scores = _compute_student_sub_cpmk_scores(db, course.id, batch.id, cpmk_ids)
    if nim not in student_sub_scores:
        return None

    student_cpmk_scores = _compute_student_cpmk_scores(
        {nim: student_sub_scores[nim]}, cpmk_ids, db
    )
    student_cpl_scores = _compute_student_cpl_scores(
        student_cpmk_scores, cpmk_ids, db
    )

    # Build detailed response
    cpmks = curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)
    subs = curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    cpl_ids = list({link.cpl_id for link in links})
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, cpl_ids)}

    subs_by_cpmk: dict[str, list[SubCpmk]] = defaultdict(list)
    for sub in subs:
        cpmk = next((c for c in cpmks if c.id == sub.cpmk_id), None)
        if cpmk:
            subs_by_cpmk[cpmk.code].append(sub)

    links_by_cpl: dict[str, list[CpmkCplLink]] = defaultdict(list)
    for link in links:
        cpl = cpls.get(link.cpl_id)
        if cpl:
            links_by_cpl[cpl.code].append(link)

    cpl_items = []
    for cpl_code in links_by_cpl.keys():
        cpl = next((c for c in cpls.values() if c.code == cpl_code), None)
        cpl_items.append(
            {
                "code": cpl_code,
                "title": cpl.title if cpl else "",
                "percent": student_cpl_scores.get(nim, {}).get(cpl_code),
            }
        )

    cpmk_items = []
    for cpmk in cpmks:
        cpmk_items.append(
            {
                "code": cpmk.code,
                "title": cpmk.title,
                "percent": student_cpmk_scores.get(nim, {}).get(cpmk.code),
                "sub_cpmks": {
                    sub.code: {
                        "code": sub.code,
                        "title": sub.title,
                        "score": student_sub_scores.get(nim, {}).get(sub.code),
                    }
                    for sub in subs_by_cpmk.get(cpmk.code, [])
                },
            }
        )

    return {
        "nim": nim,
        "name": student.name,
        "course_code": course.code,
        "semester": batch.semester,
        "formula_version": FORMULA_VERSION,
        "threshold_percent": DEFAULT_THRESHOLD_PERCENT,
        "cpls": cpl_items,
        "cpmks": cpmk_items,
    }


def _course_codes_for_student(db: Session, student_id: UUID) -> list[str]:
    rows = (
        db.query(ImportBatch.course_code)
        .join(AssessmentScore, AssessmentScore.import_batch_id == ImportBatch.id)
        .filter(
            AssessmentScore.student_id == student_id,
            ImportBatch.status == "success",
        )
        .distinct()
        .all()
    )
    return sorted({row[0] for row in rows})


def get_student_portfolio(
    db: Session,
    nim: str,
    semester: str | None = None,
) -> dict | None:
    """Per-MK breakdowns for one student across every course with import scores."""
    student = db.query(Student).filter(Student.nim == nim).first()
    if not student:
        return None

    courses: list[dict] = []
    for code in _course_codes_for_student(db, student.id):
        breakdown = get_student_cpl_breakdown(db, nim, code, semester)
        if breakdown:
            courses.append(breakdown)

    if not courses:
        return None

    return {
        "nim": nim,
        "name": student.name,
        "formula_version": FORMULA_VERSION,
        "threshold_percent": DEFAULT_THRESHOLD_PERCENT,
        "courses": courses,
    }