"""
CPL aggregation — on-read, no cache table.

Formula: .docs/prd/references/cpl-aggregation-formula-v2.md
1. Component → sub-CPMK: weighted mean. Blank scores dropped. Numeric 0 kept.
   A missing component weight is an import error; it is not treated as 1.
2. Sub-CPMK → CPMK: weighted mean. Weight is the sum of that sub-CPMK's component weights
   until a prodi file stores an explicit RPS weight.
3. CPMK → CPL: weighted mean via cpmk_cpl_links.weight. Null link weight is equal (1).
4. Course summary: mean of per-student CPL scores. Cohort angkatan is students.angkatan.
"""
from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence
from typing import TYPE_CHECKING

from sqlalchemy.orm import Session

from app.services.semester_key import study_semester, semester_key

from app.controllers.curriculum import curriculum_controller
from app.exceptions import AppException
from app.models.curriculum import Cpl, Cpmk, CpmkCplLink, SubCpmk
from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    ImportBatch,
    Student,
)

if TYPE_CHECKING:
    from uuid import UUID


FORMULA_VERSION = "cpl-aggregate-v2"
WEIGHT_SOURCE_COMPONENT_SUM = "jumlah bobot komponen"
DEFAULT_THRESHOLD_PERCENT = 70.0
# ponytail: leave of absence not modeled; full-list scan ceiling for cohort pages; per-course-semester breakdown ceiling for terms.


def derive_angkatan(nim: str) -> int | None:
    """NIM guess only. Cohort filters use students.angkatan (the entry year).

    # ponytail: NIM[2:4]+2000, no year bound. Import writes students.angkatan via angkatan_if_valid.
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


def weighted_mean(
    values: Sequence[float | None], weights: Sequence[float | None]
) -> float | None:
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


def level1_sub_cpmk(scores: list[float | None], weights: list[float]) -> float | None:
    """Komponen → Sub-CPMK. Blank scores are already None and drop out. 0 stays."""
    return weighted_mean(scores, weights)


def level2_cpmk(scores: list[float | None], weights: list[float]) -> float | None:
    """Sub-CPMK → CPMK. Caller passes explicit RPS weights or component-weight sums."""
    return weighted_mean(scores, weights)


def level3_cpl(scores: list[float | None], weights: list[float]) -> float | None:
    """CPMK → CPL inside one course. Null link weights are passed in as equal shares."""
    return weighted_mean(scores, weights)


def _nim_of(key) -> str:
    return key[1] if isinstance(key, tuple) else str(key)


def _filter_scores_by_angkatan(db: Session, scores: dict, angkatan: int | None) -> dict:
    """Keep rows whose stored entry year matches. NIM digits are not the filter."""
    if angkatan is None or not scores:
        return scores
    nims = {_nim_of(key) for key in scores}
    rows = db.query(Student.nim, Student.angkatan).filter(Student.nim.in_(nims)).all()
    years = {nim: year for nim, year in rows}
    return {key: value for key, value in scores.items() if years.get(_nim_of(key)) == angkatan}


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


def _batches_for_scope(db: Session, course_code: str, semester: str | None) -> list[ImportBatch]:
    """Success batches for one semester. Omitted semester = latest label, every class."""
    query = db.query(ImportBatch).filter(
        ImportBatch.course_code == course_code.upper(),
        ImportBatch.status == "success",
    )
    if not semester:
        latest = query.order_by(ImportBatch.created_at.desc()).first()
        if latest is None:
            return []
        semester = latest.semester
    return query.filter(ImportBatch.semester == semester).all()


def resolve_component_weight(batch_weights, simkur_code: str, component_weight) -> float | None:
    """Per-import map wins. The course column remains for batches imported before that map."""
    if isinstance(batch_weights, dict) and batch_weights.get(simkur_code) is not None:
        return float(batch_weights[simkur_code])
    if component_weight is None:
        return None
    return float(component_weight)


def _offering_pairs(
    db: Session, batch_ids: list
) -> dict[tuple, dict[str, list[tuple[float, float]]]]:
    """(batch_id, nim) -> sub code -> scored (value, weight). Null scores dropped."""
    if not batch_ids:
        return {}
    rows = (
        db.query(
            AssessmentScore.import_batch_id,
            Student.nim,
            SubCpmk.code,
            AssessmentScore.score,
            AssessmentComponent.weight,
            AssessmentComponent.simkur_code,
            ImportBatch.component_weights,
        )
        .join(Student, AssessmentScore.student_id == Student.id)
        .join(AssessmentComponent, AssessmentScore.component_id == AssessmentComponent.id)
        .join(SubCpmk, AssessmentComponent.sub_cpmk_id == SubCpmk.id)
        .join(ImportBatch, AssessmentScore.import_batch_id == ImportBatch.id)
        .filter(AssessmentScore.import_batch_id.in_(batch_ids))
        .all()
    )
    paired: dict[tuple, dict[str, list[tuple[float, float]]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for batch_id, nim, sub_code, score, component_weight, simkur_code, batch_weights in rows:
        weight = resolve_component_weight(batch_weights, simkur_code, component_weight)
        if score is None or weight is None:
            continue
        paired[(batch_id, nim)][sub_code].append((float(score), weight))
    return paired


def _means_and_weights(paired: dict) -> tuple[dict, dict]:
    scores: dict = {}
    weights: dict = {}
    for key, subs in paired.items():
        score_row: dict[str, float] = {}
        weight_row: dict[str, float] = {}
        for code, items in subs.items():
            mean = level1_sub_cpmk([item[0] for item in items], [item[1] for item in items])
            if mean is None:
                continue
            score_row[code] = mean
            weight_row[code] = sum(item[1] for item in items)
        if score_row:
            scores[key] = score_row
            weights[key] = weight_row
    return scores, weights


def _compute_student_cpmk_scores(
    student_sub_scores: dict,
    sub_weights: dict,
    cpmk_ids: list,
    db: Session,
) -> dict:
    """CPMK = weighted mean of sub scores. Sub weight = sum of scored component weights."""
    subs = curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)
    cpmks = {c.id: c for c in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)}

    subs_by_cpmk: dict[str, list[SubCpmk]] = defaultdict(list)
    for sub in subs:
        cpmk = cpmks.get(sub.cpmk_id)
        if cpmk:
            subs_by_cpmk[cpmk.code].append(sub)

    result: dict = defaultdict(dict)
    for key, sub_scores in student_sub_scores.items():
        key_weights = sub_weights.get(key, {})
        for cpmk_code, sub_list in subs_by_cpmk.items():
            values = []
            weights = []
            for sub in sub_list:
                if sub.code in sub_scores and key_weights.get(sub.code) is not None:
                    values.append(sub_scores[sub.code])
                    weights.append(key_weights[sub.code])
            if values:
                mean = level2_cpmk(values, weights)
                if mean is not None:
                    result[key][cpmk_code] = mean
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
                mean = level3_cpl(values, weights)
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

    batches = _batches_for_scope(db, course_code, semester)
    if not batches:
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
    sub_scores, sub_weights = _means_and_weights(_offering_pairs(db, [b.id for b in batches]))
    student_cpmk_scores = _compute_student_cpmk_scores(sub_scores, sub_weights, cpmk_ids, db)

    student_cpmk_scores = _filter_scores_by_angkatan(db, student_cpmk_scores, angkatan)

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
        raise AppException(404, "Course not found")

    batches = _batches_for_scope(db, course_code, semester)
    scope_semester = batches[0].semester if batches else semester
    if not batches:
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
            "semester": scope_semester,
            "threshold_percent": threshold_percent,
            "student_count": 0,
            "formula_version": FORMULA_VERSION,
            "cpls": [],
        }

    # Get CPLs linked to these CPMKs
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    cpl_ids = list({link.cpl_id for link in links})
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, cpl_ids)}

    sub_scores, sub_weights = _means_and_weights(_offering_pairs(db, [b.id for b in batches]))
    student_cpmk_scores = _compute_student_cpmk_scores(sub_scores, sub_weights, cpmk_ids, db)
    student_cpl_scores = _compute_student_cpl_scores(student_cpmk_scores, cpmk_ids, db)

    student_cpl_scores = _filter_scores_by_angkatan(db, student_cpl_scores, angkatan)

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
        "semester": scope_semester,
        "threshold_percent": threshold_percent,
        "student_count": total_students,
        "formula_version": FORMULA_VERSION,
        "cpls": cpl_items,
    }


def _component_scores(db: Session, nim: str, batch_ids: list) -> list[dict]:
    if not batch_ids:
        return []
    rows = (
        db.query(
            AssessmentComponent.simkur_code,
            AssessmentComponent.label,
            AssessmentScore.score,
        )
        .join(AssessmentScore, AssessmentScore.component_id == AssessmentComponent.id)
        .join(Student, AssessmentScore.student_id == Student.id)
        .filter(Student.nim == nim, AssessmentScore.import_batch_id.in_(batch_ids))
        .order_by(AssessmentComponent.simkur_code)
        .all()
    )
    return [
        {"code": code, "label": label, "score": None if score is None else float(score)}
        for code, label, score in rows
    ]


def _scores_only(student: Student, course, batches: list, scores: list[dict]) -> dict:
    return {
        "nim": student.nim,
        "name": student.name,
        "course_code": course.code,
        "semester": batches[0].semester,
        "formula_version": FORMULA_VERSION,
        "threshold_percent": DEFAULT_THRESHOLD_PERCENT,
        "cpls": [],
        "cpmks": [],
        "scores": scores,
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

    batches = _batches_for_scope(db, course_code, semester)
    if not batches:
        return {"_error": "no_import_batch"}

    batch_ids = [b.id for b in batches]
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    if not cpmk_ids:
        scores = _component_scores(db, nim, batch_ids)
        if not scores:
            return None
        return _scores_only(student, course, batches, scores)

    merged: dict[str, list[tuple[float, float]]] = defaultdict(list)
    for (batch_id, row_nim), subs in _offering_pairs(db, batch_ids).items():
        if row_nim != nim:
            continue
        for code, items in subs.items():
            merged[code].extend(items)
    if not merged:
        scores = _component_scores(db, nim, batch_ids)
        if not scores:
            return None
        return _scores_only(student, course, batches, scores)
    student_sub_scores, sub_weights = _means_and_weights({nim: merged})
    student_cpmk_scores = _compute_student_cpmk_scores(student_sub_scores, sub_weights, cpmk_ids, db)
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
        percent = student_cpl_scores.get(nim, {}).get(cpl_code)
        cpl_items.append(
            {
                "code": cpl_code,
                "title": cpl.title if cpl else "",
                "percent": percent,
                "met_threshold": None
                if percent is None
                else percent >= DEFAULT_THRESHOLD_PERCENT,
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
        "semester": batches[0].semester,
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


def list_students(
    db: Session,
    angkatan: int | None = None,
    q: str | None = None,
) -> list[dict]:
    # ponytail: full list, no pagination. Add limit/offset if one cohort is slow.
    from app.models.simkur import AssessmentScore, ImportBatch, Student
    query = (
        db.query(Student)
        .join(AssessmentScore, AssessmentScore.student_id == Student.id)
        .join(ImportBatch, AssessmentScore.import_batch_id == ImportBatch.id)
        .filter(ImportBatch.status == "success")
        .distinct()
    )
    if angkatan is not None:
        query = query.filter(Student.angkatan == angkatan)
    if q:
        like_q = f"%{q}%"
        query = query.filter(
            (Student.nim.ilike(like_q)) | (Student.name.ilike(like_q))
        )
    # ponytail: sort in Python. Postgres rejects DISTINCT plus ORDER BY coalesce.
    rows = query.all()
    rows.sort(key=lambda s: (-(s.angkatan if s.angkatan is not None else -9999), s.nim))
    out = []
    for s in rows:
        met, total = get_student_profile_counts(db, s.nim)
        out.append({
            "nim": s.nim,
            "name": s.name,
            "angkatan": s.angkatan,
            "cpl_met": met,
            "cpl_total": total,
        })
    return out


def _profile_from_courses(courses: list[dict]) -> list[dict]:
    profile_items = []
    cpl_codes = set()
    for c in courses:
        for item in c.get("cpls", []):
            cpl_codes.add(item.get("code"))
    for code in sorted(cpl_codes):
        percents = [
            c["cpls"][i]["percent"]
            for c in courses
            for i, it in enumerate(c.get("cpls", []))
            if it.get("code") == code and it.get("percent") is not None
        ]
        mean_p = round(sum(percents)/len(percents), 2) if percents else None
        if mean_p is not None:
            profile_items.append({
                "code": code,
                "title": next((it.get("title") for c in courses for it in c.get("cpls", []) if it.get("code") == code), ""),
                "percent": mean_p,
                "met_threshold": mean_p >= DEFAULT_THRESHOLD_PERCENT,
            })
    return profile_items


def get_student_profile_counts(db: Session, nim: str) -> tuple[int, int]:
    # ponytail: full-list scan per student; profile counts reuse latest courses only, no terms.
    student = db.query(Student).filter(Student.nim == nim).first()
    if not student:
        return 0, 0
    courses: list[dict] = []
    for code in _course_codes_for_student(db, student.id):
        breakdown = get_student_cpl_breakdown(db, nim, code, None)
        if breakdown and isinstance(breakdown, dict) and "_error" not in breakdown:
            courses.append(breakdown)
    profile = _profile_from_courses(courses)
    met = sum(1 for p in profile if p.get("met_threshold"))
    return met, len(profile)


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
        if isinstance(breakdown, dict) and "_error" not in breakdown:
            courses.append(breakdown)

    # terms: one per (course_code, semester) success batch for this student
    terms: list[dict] = []
    # collect batch semesters from student scores
    batch_rows = (
        db.query(ImportBatch.course_code, ImportBatch.semester)
        .join(AssessmentScore, AssessmentScore.import_batch_id == ImportBatch.id)
        .join(Student, AssessmentScore.student_id == Student.id)
        .filter(Student.nim == nim, ImportBatch.status == "success")
        .distinct()
        .all()
    )
    # ponytail: terms calls breakdown once per course-semester; O(course×semester) scan. Single joined query if cohort page gets slow.
    seen_term_keys = set()
    for code, sem in batch_rows:
        key = (code.upper() if code else None, sem)
        if key in seen_term_keys:
            continue
        seen_term_keys.add(key)
        bd = get_student_cpl_breakdown(db, nim, code, sem)
        if bd and isinstance(bd, dict) and "_error" not in bd:
            term_item = dict(bd)
            term_item["study_semester"] = study_semester(sem, student.angkatan)
            terms.append(term_item)
    terms.sort(key=lambda t: (t.get("study_semester") is None, t.get("study_semester") or 0, semester_key(t.get("semester")) or 0, t.get("course_code") or ""))

    profile_items = _profile_from_courses(courses)

    # timeline from terms
    # ponytail: terms calls breakdown once per course-semester; single joined query if cohort page gets slow
    timeline_map: dict[str, dict[int, list[float | None]]] = {}
    for t in terms:
        ss = t.get("study_semester")
        if ss is None:
            continue
        for item in t.get("cpls", []):
            code = item.get("code")
            if code:
                timeline_map.setdefault(code, {}).setdefault(ss, []).append(item.get("percent"))
    timeline = []
    for code in sorted(timeline_map):
        pts = []
        for ss in sorted(timeline_map[code]):
            percents = [p for p in timeline_map[code][ss] if p is not None]
            mean_p = round(sum(percents) / len(percents), 2) if percents else None
            pts.append({
                "study_semester": ss,
                "percent": mean_p,
                "met_threshold": mean_p is not None and mean_p >= DEFAULT_THRESHOLD_PERCENT,
            })
        timeline.append({
            "code": code,
            "title": next((it.get("title") for t in terms for it in t.get("cpls", []) if it.get("code") == code), ""),
            "points": pts,
        })

    return {
        "nim": nim,
        "name": student.name,
        "angkatan": student.angkatan,
        "terms": terms,
        "cpl_profile": profile_items,
        "cpl_timeline": timeline,
        "formula_version": FORMULA_VERSION,
        "threshold_percent": DEFAULT_THRESHOLD_PERCENT,
        "courses": courses,
    }