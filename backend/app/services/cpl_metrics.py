"""v2 metrics. Pure functions take already-loaded rows. v1.1 summary is not recomputed here."""

from __future__ import annotations

from collections import defaultdict

from fastapi import status
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.exceptions import AppException
from app.models.curriculum import Cpmk, SubCpmk, Threshold
from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    ImportBatch,
    Student,
)
from app.services.cpl_aggregate import (
    FORMULA_VERSION,
    get_course_cpl_summary,
    resolve_component_weight,
)

MIN_N = 5
SENSITIVITY_CUTS = (56, 60, 66, 70, 75)


def compute_unit_metrics(
    scores: list[float | None],
    skor_min: float,
    proporsi_min: float,
    min_n: int = MIN_N,
) -> dict:
    values = [score for score in scores if score is not None]
    n = len(values)
    if n == 0:
        return {"n": 0, "rata_skor": None, "pct_capai": None, "status": "N_KECIL"}
    rata = round(sum(values) / n, 2)
    pct = round(sum(1 for score in values if score >= skor_min) / n * 100, 1)
    if n < min_n:
        status_name = "N_KECIL"
    elif pct + 1e-9 >= proporsi_min * 100:
        status_name = "TERCAPAI"
    else:
        status_name = "BELUM"
    return {"n": n, "rata_skor": rata, "pct_capai": pct, "status": status_name}


def rank_contributors(
    subs: list[dict],
    skor_min: float,
    proporsi_min: float,
) -> list[dict]:
    """subs: {level, code, title, course_code, rata_skor, pct_capai, link_w, sub_w, cpmk_code, assessments}."""
    link_of: dict[str, float] = {}
    sub_sum: dict[str, float] = defaultdict(float)
    for sub in subs:
        link_of[sub["cpmk_code"]] = sub["link_w"]
        sub_sum[sub["cpmk_code"]] += sub["sub_w"]
    link_total = sum(link_of.values()) or 1.0
    ranked = []
    for sub in subs:
        weight_total = sub_sum[sub["cpmk_code"]] or 1.0
        effective = (sub["link_w"] / link_total) * (sub["sub_w"] / weight_total)
        rata = sub["rata_skor"]
        gap = max(0.0, skor_min - rata) * effective if rata is not None else 0.0
        ranked.append({**sub, "effective_weight": round(effective, 4), "gap_score": round(gap, 4)})
    ranked.sort(key=lambda row: (-row["gap_score"], row["code"]))
    return ranked


def histogram_bins(scores: list[float | None], min_n: int = MIN_N) -> dict:
    values = [score for score in scores if score is not None]
    n = len(values)
    if n < min_n:
        return {"bins": [], "n": n}
    bins = [{"lo": start, "hi": start + 10, "count": 0} for start in range(0, 100, 10)]
    for score in values:
        index = 9 if score >= 100 else max(0, min(9, int(score // 10)))
        bins[index]["count"] += 1
    return {"bins": bins, "n": n}


def sensitivity_rows(
    scores: list[float | None],
    proporsi_min: float,
    cuts: tuple[int, ...] = SENSITIVITY_CUTS,
) -> list[dict]:
    rows = []
    for cut in cuts:
        metrics = compute_unit_metrics(scores, cut, proporsi_min)
        rows.append({"skor_min": cut, "pct_capai": metrics["pct_capai"], "n": metrics["n"], "status": metrics["status"]})
    return rows


def _threshold_params(db: Session, skor_min: float | None, proporsi_min: float | None) -> dict:
    row = db.query(Threshold).filter(Threshold.scope == "global").first()
    if row is None:
        row = Threshold(scope="global", skor_min=66, proporsi_min=0.75, is_official=False)
        db.add(row)
        db.commit()
    overridden = skor_min is not None or proporsi_min is not None
    return {
        "skor_min": float(skor_min if skor_min is not None else row.skor_min),
        "proporsi_min": float(proporsi_min if proporsi_min is not None else row.proporsi_min),
        "min_n": MIN_N,
        "is_official": bool(row.is_official) and not overridden,
    }


def _batches(
    db: Session,
    course_code: str,
    semester: str | None,
    class_section: str | None,
) -> list[ImportBatch]:
    query = db.query(ImportBatch).filter(
        ImportBatch.course_code == course_code.upper(),
        ImportBatch.status == "success",
    )
    if class_section:
        query = query.filter(ImportBatch.class_section == class_section)
    if semester:
        return query.filter(ImportBatch.semester == semester).all()
    latest = query.order_by(ImportBatch.semester_key.desc(), ImportBatch.created_at.desc()).first()
    if latest is None:
        return []
    return query.filter(ImportBatch.semester == latest.semester).all()


def _score_rows(db: Session, batch_ids: list, angkatan: int | None) -> list:
    if not batch_ids:
        return []
    query = (
        db.query(
            AssessmentScore.import_batch_id,
            ImportBatch.semester,
            ImportBatch.semester_key,
            ImportBatch.class_section,
            Student.nim,
            AssessmentComponent.simkur_code,
            AssessmentComponent.label,
            AssessmentComponent.weight,
            ImportBatch.component_weights,
            AssessmentScore.score,
            SubCpmk.code.label("sub_code"),
            SubCpmk.title.label("sub_title"),
            Cpmk.code.label("cpmk_code"),
            Cpmk.title.label("cpmk_title"),
        )
        .join(ImportBatch, AssessmentScore.import_batch_id == ImportBatch.id)
        .join(Student, AssessmentScore.student_id == Student.id)
        .join(AssessmentComponent, AssessmentScore.component_id == AssessmentComponent.id)
        .join(SubCpmk, AssessmentComponent.sub_cpmk_id == SubCpmk.id)
        .join(Cpmk, SubCpmk.cpmk_id == Cpmk.id)
        .filter(AssessmentScore.import_batch_id.in_(batch_ids))
    )
    if angkatan is not None:
        query = query.filter(Student.angkatan == angkatan)
    return query.all()


def _rollup(rows, link_by_cpmk: dict[str, list[tuple[str, str, float]]]) -> dict:
    grouped: dict[tuple, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    info: dict[str, dict] = {}
    assess: dict[tuple, list] = defaultdict(list)
    for row in rows:
        weight = resolve_component_weight(row.component_weights, row.simkur_code, row.weight)
        if row.score is None or weight is None:
            continue
        key = (row.import_batch_id, row.nim, row.semester, row.semester_key, row.class_section)
        sub_code, sub_title, cpmk_code, cpmk_title = (
            row.sub_code,
            row.sub_title,
            row.cpmk_code,
            row.cpmk_title,
        )
        grouped[key][sub_code].append((float(row.score), weight, cpmk_code))
        info[sub_code] = {"title": sub_title, "cpmk": cpmk_code, "cpmk_title": cpmk_title}
        info[cpmk_code] = {"title": cpmk_title}
        assess[(sub_code, row.simkur_code)].append(
            (float(row.score), weight, row.label or row.simkur_code, key)
        )
    sub_scores: dict[tuple, dict[str, float]] = defaultdict(dict)
    sub_weights: dict[tuple, dict[str, float]] = defaultdict(dict)
    cpmk_of_sub: dict[str, str] = {}
    for key, subs in grouped.items():
        for sub_code, items in subs.items():
            total_w = sum(item[1] for item in items)
            if total_w == 0:
                continue
            sub_scores[key][sub_code] = sum(item[0] * item[1] for item in items) / total_w
            sub_weights[key][sub_code] = total_w
            cpmk_of_sub[sub_code] = items[0][2]
    cpmk_scores: dict[tuple, dict[str, float]] = defaultdict(dict)
    for key, subs in sub_scores.items():
        by_cpmk: dict[str, list[tuple[float, float]]] = defaultdict(list)
        for sub_code, score in subs.items():
            by_cpmk[cpmk_of_sub[sub_code]].append((score, sub_weights[key][sub_code]))
        for cpmk_code, pairs in by_cpmk.items():
            total_w = sum(pair[1] for pair in pairs)
            if total_w == 0:
                continue
            cpmk_scores[key][cpmk_code] = sum(pair[0] * pair[1] for pair in pairs) / total_w
    cpl_scores: dict[tuple, dict[str, float]] = defaultdict(dict)
    for key, cpmks in cpmk_scores.items():
        by_cpl: dict[str, list[tuple[float, float]]] = defaultdict(list)
        for cpmk_code, score in cpmks.items():
            for cpl_code, _title, link_w in link_by_cpmk.get(cpmk_code, []):
                by_cpl[cpl_code].append((score, link_w))
                info[cpl_code] = info.get(cpl_code, {})
        for cpl_code, pairs in by_cpl.items():
            total_w = sum(pair[1] for pair in pairs)
            if total_w == 0:
                continue
            cpl_scores[key][cpl_code] = sum(pair[0] * pair[1] for pair in pairs) / total_w
    return {
        "sub_scores": sub_scores,
        "sub_weights": sub_weights,
        "cpmk_scores": cpmk_scores,
        "cpl_scores": cpl_scores,
        "info": info,
        "cpmk_of_sub": cpmk_of_sub,
        "assess": assess,
    }


def _collect(score_map: dict, code: str) -> list[float]:
    return [scores[code] for scores in score_map.values() if code in scores]


def _units(rolled, params, course_code: str) -> list[dict]:
    info = rolled["info"]
    units = []
    for code in sorted(rolled["cpmk_of_sub"]):
        metrics = compute_unit_metrics(_collect(rolled["sub_scores"], code), params["skor_min"], params["proporsi_min"])
        units.append({"level": "sub_cpmk", "code": code, "title": info[code]["title"], "course_code": course_code, **metrics})
    cpmk_codes = sorted({info[code]["cpmk"] for code in rolled["cpmk_of_sub"]})
    for code in cpmk_codes:
        metrics = compute_unit_metrics(_collect(rolled["cpmk_scores"], code), params["skor_min"], params["proporsi_min"])
        units.append({"level": "cpmk", "code": code, "title": info[code]["title"], "course_code": course_code, **metrics})
    cpl_codes = sorted({code for scores in rolled["cpl_scores"].values() for code in scores})
    for code in cpl_codes:
        metrics = compute_unit_metrics(_collect(rolled["cpl_scores"], code), params["skor_min"], params["proporsi_min"])
        units.append({"level": "cpl", "code": code, "title": info.get(code, {}).get("title", code), "course_code": course_code, **metrics})
    return units


def _link_map(db: Session, cpmk_ids: list) -> tuple[dict, dict]:
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, list({link.cpl_id for link in links}))}
    cpmks = {c.id: c.code for c in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)}
    link_by_cpmk: dict[str, list[tuple[str, str, float]]] = defaultdict(list)
    for link in links:
        cpl = cpls.get(link.cpl_id)
        cpmk_code = cpmks.get(link.cpmk_id)
        if cpl is None or cpmk_code is None:
            continue
        link_by_cpmk[cpmk_code].append((cpl.code, cpl.title, float(link.weight) if link.weight is not None else 1.0))
    return link_by_cpmk, {cpl.code: cpl.title for cpl in cpls.values()}


def _prepare(db: Session, course_code: str, semester, class_section, angkatan, skor_min, proporsi_min):
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    params = _threshold_params(db, skor_min, proporsi_min)
    batches = _batches(db, course_code, semester, class_section)
    rows = _score_rows(db, [b.id for b in batches], angkatan)
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    link_by_cpmk, cpl_titles = _link_map(db, cpmk_ids)
    rolled = _rollup(rows, link_by_cpmk)
    for code, title in cpl_titles.items():
        rolled["info"].setdefault(code, {})["title"] = title
    return course, params, batches, rows, rolled


def get_metrics(db: Session, course_code: str, semester=None, class_section=None, angkatan=None, skor_min=None, proporsi_min=None) -> dict:
    course, params, batches, _rows, rolled = _prepare(
        db, course_code, semester, class_section, angkatan, skor_min, proporsi_min
    )
    scope_semester = batches[0].semester if batches else semester
    v1 = get_course_cpl_summary(db, course_code, scope_semester, angkatan=angkatan)
    return {
        "formula_version": FORMULA_VERSION,
        "params": params,
        "mapping_status": course.mapping_status,
        "v1_cpls": v1["cpls"],
        "units": _units(rolled, params, course.code),
    }


def get_trend(db: Session, course_code: str, class_section=None, angkatan=None, skor_min=None, proporsi_min=None) -> list[dict]:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    params = _threshold_params(db, skor_min, proporsi_min)
    query = db.query(ImportBatch).filter(
        ImportBatch.course_code == course.code, ImportBatch.status == "success"
    )
    if class_section:
        query = query.filter(ImportBatch.class_section == class_section)
    batches = query.all()
    by_semester: dict[str, list[ImportBatch]] = defaultdict(list)
    for batch in batches:
        by_semester[batch.semester].append(batch)
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    link_by_cpmk, cpl_titles = _link_map(db, cpmk_ids)
    points = []
    for semester, group in sorted(by_semester.items(), key=lambda item: item[1][0].semester_key):
        rows = _score_rows(db, [b.id for b in group], angkatan)
        rolled = _rollup(rows, link_by_cpmk)
        for unit in _units(rolled, params, course.code):
            if unit["level"] != "cpl":
                continue
            points.append(
                {
                    "semester": semester,
                    "semester_key": group[0].semester_key,
                    "class_section": class_section,
                    "level": unit["level"],
                    "code": unit["code"],
                    "title": cpl_titles.get(unit["code"], unit["title"]),
                    "n": unit["n"],
                    "rata_skor": unit["rata_skor"],
                    "pct_capai": unit["pct_capai"],
                    "status": unit["status"],
                }
            )
    return points


def _assessment_rows(rolled, sub_code: str, skor_min: float, proporsi_min: float) -> list[dict]:
    flagged_below = 1 - proporsi_min
    rows = []
    for (code, simkur), items in rolled["assess"].items():
        if code != sub_code:
            continue
        scores = [item[0] for item in items]
        weight = items[0][1]
        name = items[0][2]
        n = len(scores)
        below = sum(1 for score in scores if score < skor_min) / n if n else 0
        rows.append(
            {
                "no": simkur,
                "nama": name,
                "kategori": None,
                "bobot": weight,
                "rata": round(sum(scores) / n, 2) if n else None,
                "pct_below": round(below * 100, 1) if n else None,
                "flag": "PERLU TINDAK LANJUT" if n and below > flagged_below else None,
            }
        )
    rows.sort(key=lambda row: str(row["no"]))
    return rows


def get_contributors(db: Session, course_code: str, cpl_code: str, semester=None, class_section=None, angkatan=None, skor_min=None, proporsi_min=None) -> list[dict]:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    cpl = curriculum_controller.get_cpl_by_code(db, cpl_code)
    if cpl is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "CPL not found")
    _course, params, _batches_found, _rows, rolled = _prepare(
        db, course_code, semester, class_section, angkatan, skor_min, proporsi_min
    )
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    link_by_cpmk, _titles = _link_map(db, cpmk_ids)
    subs = []
    for sub_code, meta in rolled["info"].items():
        if "cpmk" not in meta:
            continue
        cpmk_code = meta["cpmk"]
        linked = [item for item in link_by_cpmk.get(cpmk_code, []) if item[0] == cpl.code]
        if not linked:
            continue
        metrics = compute_unit_metrics(_collect(rolled["sub_scores"], sub_code), params["skor_min"], params["proporsi_min"])
        weights = [row[sub_code] for row in rolled["sub_weights"].values() if sub_code in row]
        subs.append(
            {
                "level": "sub_cpmk",
                "code": sub_code,
                "title": meta["title"],
                "course_code": course.code,
                "rata_skor": metrics["rata_skor"],
                "pct_capai": metrics["pct_capai"],
                "link_w": linked[0][2],
                "sub_w": sum(weights) / len(weights) if weights else 0.0,
                "cpmk_code": cpmk_code,
                "assessments": _assessment_rows(rolled, sub_code, params["skor_min"], params["proporsi_min"]),
            }
        )
    return rank_contributors(subs, params["skor_min"], params["proporsi_min"])


def get_distribution(db: Session, course_code: str, cpl_code: str, semester=None, class_section=None, angkatan=None) -> dict:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    if curriculum_controller.get_cpl_by_code(db, cpl_code) is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "CPL not found")
    _course, _params, _batches_found, _rows, rolled = _prepare(
        db, course_code, semester, class_section, angkatan, None, None
    )
    return histogram_bins(_collect(rolled["cpl_scores"], cpl_code))


def get_sensitivity(db: Session, course_code: str, cpl_code: str, class_section=None, angkatan=None) -> dict:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    if curriculum_controller.get_cpl_by_code(db, cpl_code) is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "CPL not found")
    params = _threshold_params(db, None, None)
    query = db.query(ImportBatch).filter(ImportBatch.course_code == course.code, ImportBatch.status == "success")
    if class_section:
        query = query.filter(ImportBatch.class_section == class_section)
    latest = query.order_by(ImportBatch.semester_key.desc(), ImportBatch.created_at.desc()).first()
    if latest is None:
        return {"semester": None, "rows": sensitivity_rows([], params["proporsi_min"])}
    _course, params, _b, _r, rolled = _prepare(
        db, course_code, latest.semester, class_section, angkatan, None, None
    )
    return {
        "semester": latest.semester,
        "rows": sensitivity_rows(_collect(rolled["cpl_scores"], cpl_code), params["proporsi_min"]),
    }
