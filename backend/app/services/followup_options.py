from collections import defaultdict

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.followups import list_pics, list_targets
from app.controllers.simkur import simkur_controller
from app.services.cpl_metrics import get_metrics
from app.services.cpl_program import get_program
from app.services.followups import linked_subs, normalize_code
from app.services.semester_key import semester_key, semesters_after


def _weakest(option: dict) -> tuple[bool, float, str]:
    percent = option["percent"]
    return percent is None, percent if percent is not None else 0, option["code"]


def get_form_options(
    db: Session,
    raw_course: str | None,
    raw_cpl: str | None,
    semester: str | None,
) -> dict:
    course_code = normalize_code(raw_course) if raw_course else None
    cpl_code = normalize_code(raw_cpl) if raw_cpl else None
    semesters_by_course: dict[str, list[dict]] = defaultdict(list)
    imported: dict[str, int] = {}
    for code, label, stored_key in simkur_controller.imported_course_semesters(db):
        key = stored_key or semester_key(label)
        if key:
            semesters_by_course[code].append({"value": label, "key": key})
            imported[label] = key
    all_semesters = [
        {"value": label, "key": key}
        for label, key in sorted(imported.items(), key=lambda item: (-item[1], item[0]))
    ]
    program = get_program(db, semester=semester if semester in imported else None)
    by_code = {item["code"]: item for item in program["cpls"]}
    cpls = curriculum_controller.list_cpls(db)
    cpl_options = []
    for cpl in cpls:
        metrics = by_code.get(cpl.code, {})
        status = metrics.get("status", "N_KECIL")
        cpl_options.append(
            {
                "code": cpl.code,
                "title": cpl.title,
                "status": status,
                "percent": metrics.get("pct_capai"),
                "below_threshold": status == "BELUM",
            }
        )
    cpl_options.sort(key=lambda item: (not item["below_threshold"], *_weakest(item)))

    mapping: dict[str, set[str]] = defaultdict(set)
    courses_by_code = {}
    for mapped_cpl_code, _, _, _, course in curriculum_controller.cpl_map_rows(db):
        courses_by_code[course.code] = course
        mapping[course.code].add(mapped_cpl_code)
    selected_cpl_metrics = by_code.get(cpl_code, {})
    course_percent = {
        row["course_code"]: row["pct_capai"] for row in selected_cpl_metrics.get("contributors", [])
    }
    courses = [
        {
            "code": code,
            "name": course.name,
            "mapping_status": course.mapping_status,
            "percent": course_percent.get(code),
            "cpl_codes": sorted(mapping[code]),
            "semesters": semesters_by_course[code],
        }
        for code, course in sorted(courses_by_code.items())
        if not cpl_code or cpl_code in mapping[code]
    ]
    selected = next((course for course in courses if course["code"] == course_code), None)
    if selected is None and cpl_code and len(courses) == 1:
        selected = courses[0]
    semesters = selected["semesters"] if selected else all_semesters
    latest = semesters[0]["value"] if semesters else None
    effective_semester = (
        semester if any(term["value"] == semester for term in semesters) else latest
    )
    targets = semesters_after(all_semesters[0]["value"], 4) if all_semesters else []

    selected_cpl = next((cpl for cpl in cpls if cpl.code == cpl_code), None)
    sub_options = []
    if selected and selected_cpl:
        _, subs = linked_subs(db, courses_by_code[selected["code"]].id, selected_cpl.id)
        units = (
            get_metrics(db, selected["code"], semester=effective_semester)["units"]
            if effective_semester
            else []
        )
        by_sub = {unit["code"]: unit["pct_capai"] for unit in units if unit["level"] == "sub_cpmk"}
        sub_options = sorted(
            [
                {"code": sub.code, "title": sub.title, "percent": by_sub.get(sub.code)}
                for sub in subs
            ],
            key=_weakest,
        )
        unit = next(
            (unit for unit in units if unit["level"] == "cpl" and unit["code"] == cpl_code), None
        )
        if unit is not None:
            selected["percent"] = unit["pct_capai"]

    return {
        "cpls": cpl_options,
        "courses": courses,
        "sub_cpmks": sub_options,
        "semesters": semesters,
        "target_semesters": targets,
        "followup_targets": list_targets(db),
        "pic_suggestions": list(dict.fromkeys(pic.strip() for pic in list_pics(db) if pic.strip())),
        "defaults": {
            "semester": effective_semester,
            "semester_target": targets[0] if targets else None,
        },
        "threshold_percent": program["params"]["proporsi_min"] * 100,
    }
