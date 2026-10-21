import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from fastapi import status

from app.exceptions import AppException

DEFAULT_SEED = (
    Path(__file__).resolve().parent.parent / "data" / "seeds" / "si2514024-mapping.json"
)


def _load_seed(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise AppException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid mapping seed file"
        ) from exc


def apply_mapping_seed(db: Session, seed_path: Path | None = None) -> dict:
    """Idempotent upsert of CPL/CPMK/sub-CPMK + link assessment components by simkur_code."""
    payload = _load_seed(seed_path or DEFAULT_SEED)
    course_code = payload.get("course_code")
    if not course_code:
        raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Seed missing course_code")

    course = simkur_controller.get_course_by_code(db, course_code)
    if course is None:
        course = simkur_controller.create_course(
            db, course_code, payload.get("course_name")
        )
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
    for item in payload.get("sub_cpmks", []):
        cpmk = cpmk_by_code.get(item["cpmk_code"])
        if cpmk is None:
            raise AppException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Unknown CPMK code in seed: {item['cpmk_code']}",
            )
        db.flush()
        curriculum_controller.upsert_sub_cpmk(
            db,
            cpmk.id,
            item["code"],
            item["title"],
            item.get("simkur_code"),
        )
        sub_count += 1

    db.flush()
    linked = curriculum_controller.link_components_to_sub_cpmks(db, course.id)
    db.commit()

    return {
        "course_code": course_code,
        "cpl_count": len(cpl_by_code),
        "cpmk_count": len(cpmk_by_code),
        "sub_cpmk_count": sub_count,
        "components_linked": linked,
    }
