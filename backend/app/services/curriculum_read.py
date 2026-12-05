from fastapi import status
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.models.simkur import Course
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


def mapping_approval_issue(db: Session, course: Course) -> str | None:
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course.id)
    cpmks = curriculum_controller.list_cpmks_by_ids(db, cpmk_ids)
    if any(cpmk.title.lstrip().upper().startswith("[DEMO]") for cpmk in cpmks):
        return "Pemetaan [DEMO] belum resmi. Ganti dengan pemetaan RPS/OBE prodi."
    mapped = {link.cpmk_id for link in curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)}
    if not mapped:
        return "Hubungkan CPMK ke CPL sesuai dokumen RPS/OBE sebelum menandai pemetaan RESMI."
    linked_subs = {
        sub.id for sub in curriculum_controller.list_sub_cpmks_for_cpmks(db, list(mapped))
    }
    components = simkur_controller.get_components_by_course(db, course.id)
    if any(component.sub_cpmk_id not in linked_subs for component in components.values()):
        return "Hubungkan semua komponen penilaian ke sub-CPMK yang terpetakan ke CPL sebelum menandai RESMI."
    return None


def set_mapping_status(db: Session, course_code: str, mapping_status: str) -> CourseMappingRead:
    course = curriculum_controller.get_course_by_code(db, course_code.strip().upper(), for_update=True)
    if course is None:
        raise AppException(status.HTTP_404_NOT_FOUND, "Mata kuliah tidak ditemukan. Pilih mata kuliah dari Peta CPL.")
    if mapping_status == "RESMI" and (issue := mapping_approval_issue(db, course)):
        raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, issue)
    course.mapping_status = mapping_status
    db.commit()
    return get_course_mapping(db, course.code)
