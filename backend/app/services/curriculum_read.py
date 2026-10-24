from fastapi import status
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.services.cpl_aggregate import FORMULA_VERSION, WEIGHT_SOURCE_COMPONENT_SUM
from app.exceptions import AppException, UserNotFoundError
from app.schemas.curriculum import (
    CourseMappingRead,
    CplContributionRead,
    CplRead,
    CpmkTreeRead,
    SubCpmkRead,
)


def get_course_mapping(db: Session, course_code: str) -> CourseMappingRead:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise UserNotFoundError()

    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    cpmks = curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    subs = curriculum_controller.list_sub_cpmks_for_cpmks(db, cpmk_ids)

    cpl_ids = list({link.cpl_id for link in links})
    cpls = {c.id: c for c in curriculum_controller.get_cpls_by_ids(db, cpl_ids)}

    subs_by_cpmk: dict = {}
    for sub in subs:
        subs_by_cpmk.setdefault(sub.cpmk_id, []).append(
            SubCpmkRead.model_validate(sub)
        )

    links_by_cpmk: dict = {}
    for link in links:
        cpl = cpls.get(link.cpl_id)
        if cpl is None:
            continue
        links_by_cpmk.setdefault(link.cpmk_id, []).append(
            CplContributionRead(
                cpl=CplRead.model_validate(cpl),
                weight=float(link.weight) if link.weight is not None else None,
            )
        )

    tree = [
        CpmkTreeRead(
            id=cpmk.id,
            code=cpmk.code,
            title=cpmk.title,
            cpl_contributions=links_by_cpmk.get(cpmk.id, []),
            sub_cpmks=subs_by_cpmk.get(cpmk.id, []),
        )
        for cpmk in cpmks
    ]

    return CourseMappingRead(
        course_code=course.code,
        course_name=course.name,
        mapping_status=course.mapping_status,
        formula_version=FORMULA_VERSION,
        weight_source=WEIGHT_SOURCE_COMPONENT_SUM,
        cpmks=tree,
    )


def set_mapping_status(db: Session, course_code: str, mapping_status: str) -> CourseMappingRead:
    course = curriculum_controller.get_course_by_code(db, course_code.upper())
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Course not found")
    course.mapping_status = mapping_status
    db.commit()
    return get_course_mapping(db, course.code)
