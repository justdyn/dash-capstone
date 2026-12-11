import csv
import json
import logging
from pathlib import Path

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from fastapi import status

from app.exceptions import AppException
from app.models.simkur import Course
from app.services.curriculum_read import mapping_approval_issue

logger = logging.getLogger(__name__)

DEFAULT_SEED = (
    Path(__file__).resolve().parent.parent / "data" / "seeds" / "si2514024-mapping.json"
)
SAMPLES = Path(__file__).resolve().parents[3] / ".docs" / "data-samples"
_TITLES = {
    "CPL-08": "Mampu merancang solusi berbasis teknologi informasi",
    "CPL-10": "Mampu berkomunikasi dan bekerja dalam tim",
    "CPMK-PW-01": "Fondasi data, akses, keamanan",
    "CPMK-PW-02": "Alur akademik penuh dan kesiapan produksi",
    "CPMK-PW-03": "Kolaborasi dan komunikasi teknis",
}


def _load_seed(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise AppException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid mapping seed file"
        ) from exc


def payload_from_mapping_csv(path: Path) -> dict:
    with path.open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    cpmks: dict[str, str] = {}
    subs: dict[str, dict] = {}
    cpls: list[str] = []
    for row in rows:
        if row["cpl"] not in cpls:
            cpls.append(row["cpl"])
        cpmks[row["cpmk"]] = row["cpl"]
        bucket = subs.setdefault(
            row["sub_cpmk"],
            {
                "code": row["sub_cpmk"],
                "cpmk_code": row["cpmk"],
                "title": row["sub_cpmk"],
                "simkur_codes": [],
            },
        )
        bucket["simkur_codes"].append(str(row["assessment_id"]))
    return {
        "course_code": "SI2514024",
        "course_name": "Pemrograman Web",
        "cpls": [{"code": code, "title": _TITLES.get(code, code)} for code in cpls],
        "cpmks": [
            {
                "code": code,
                "title": _TITLES.get(code, code),
                "cpl_contributions": [{"cpl_code": cpl, "weight": 1.0}],
            }
            for code, cpl in cpmks.items()
        ],
        "sub_cpmks": list(subs.values()),
    }


def _mapping_state(db: Session, course: Course) -> tuple:
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    return (
        (course.semester_ke, course.sks),
        {(cpmk.id, cpmk.title) for cpmk in curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)},
        {(link.cpmk_id, link.cpl_id, link.weight) for link in links},
        {(cpl.id, cpl.title) for cpl in curriculum_controller.get_cpls_by_ids(db, list({link.cpl_id for link in links}))},
        {(sub.id, sub.title, sub.simkur_code) for sub in curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)},
        {(code, component.sub_cpmk_id) for code, component in simkur_controller.get_components_by_course(db, course.id).items()},
    )


def apply_mapping_seed(db: Session, seed_path: Path | None = None, variant: str | None = None, payload: dict | None = None, *, commit: bool = True) -> dict:
    """Idempotent upsert of CPL/CPMK/sub-CPMK + link assessment components by simkur_code."""
    if payload is not None:
        payload = payload
    elif variant in (None, "", "default"):
        payload = _load_seed(seed_path or DEFAULT_SEED)
    elif variant == "estimasi":
        payload = payload_from_mapping_csv(SAMPLES / "estimated_mapping_pemrograman_web.csv")
    elif variant == "dummy_grouped":
        payload = payload_from_mapping_csv(SAMPLES / "dummy_mapping_asesmen.csv")
    else:
        raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown mapping variant")
    course_code = payload.get("course_code")
    if not course_code:
        raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Seed missing course_code")

    course = curriculum_controller.get_course_by_code(db, course_code, for_update=True)
    if course is None:
        course = simkur_controller.create_course(
            db, course_code, payload.get("course_name")
        )
    official_states = [
        (item, _mapping_state(db, item))
        for item in curriculum_controller.list_courses(db)
        if item.mapping_status == "RESMI"
    ]
    # Optional (LKPS 2.0 Tabel 2.B.3); old seeds without these keys leave the columns untouched.
    for key in ("semester_ke", "sks"):
        if payload.get(key) is not None:
            setattr(course, key, int(payload[key]))
    db.flush()

    cpl_by_code: dict[str, object] = {}
    for item in payload.get("cpls", []):
        cpl = curriculum_controller.upsert_cpl(db, item["code"], item["title"])
        cpl_by_code[item["code"]] = cpl
    db.flush()

    cpmk_by_code: dict[str, object] = {}
    for item in payload.get("cpmks", []):
        cpmk = curriculum_controller.upsert_cpmk(db, item["code"], item["title"])
        db.flush()
        cpmk_by_code[item["code"]] = cpmk
        curriculum_controller.upsert_course_cpmk(db, course.id, cpmk.id)
        for link in item.get("cpl_contributions", []):
            cpl = cpl_by_code.get(link["cpl_code"])
            if cpl is None:
                raise AppException(
                    status.HTTP_422_UNPROCESSABLE_ENTITY,
                    f"Unknown CPL code in seed: {link['cpl_code']}",
                )
            db.flush()
            curriculum_controller.upsert_cpmk_cpl(
                db, cpmk.id, cpl.id, link.get("weight")
            )

    sub_count = 0
    grouped: list[tuple] = []
    for item in payload.get("sub_cpmks", []):
        cpmk = cpmk_by_code.get(item["cpmk_code"])
        if cpmk is None:
            raise AppException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Unknown CPMK code in seed: {item['cpmk_code']}",
            )
        db.flush()
        sub = curriculum_controller.upsert_sub_cpmk(
            db,
            cpmk.id,
            item["code"],
            item["title"],
            item.get("simkur_code"),
        )
        grouped.append((sub, item.get("simkur_code"), item.get("simkur_codes") or []))
        sub_count += 1

    db.flush()
    code_to_sub: dict[str, object] = {}
    for sub, single, codes in grouped:
        if single:
            code_to_sub[str(single)] = sub.id
        for simkur_code in codes:
            code_to_sub[str(simkur_code)] = sub.id
    linked = curriculum_controller.link_components_to_sub_cpmks(db, course.id, code_to_sub)
    db.flush()
    for item, before in official_states:
        issue = mapping_approval_issue(db, item)
        if issue or before != _mapping_state(db, item):
            item.mapping_status = "ESTIMASI"
            logger.warning("Pemetaan %s kembali ESTIMASI: %s", item.code, issue or "isi pemetaan berubah saat seed")
    if commit:
        db.commit()

    return {
        "course_code": course_code,
        "cpl_count": len(cpl_by_code),
        "cpmk_count": len(cpmk_by_code),
        "sub_cpmk_count": sub_count,
        "components_linked": linked,
    }
