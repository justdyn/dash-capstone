from fastapi import APIRouter

from app.controllers.curriculum import curriculum_controller
from app.exceptions import ForbiddenError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.curriculum import CplRead, CourseMappingRead, MappingSeedResult
from app.services.curriculum_read import get_course_mapping
from app.services.curriculum_seed import apply_mapping_seed

router = APIRouter(tags=["mapping"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise ForbiddenError()


@router.get("/cpl", response_model=list[CplRead])
def list_cpls(db: DbSession, user: CurrentUser) -> list[CplRead]:
    return curriculum_controller.list_cpls(db)


@router.get("/courses/{course_code}/cpmk", response_model=CourseMappingRead)
def course_cpmk_tree(
    db: DbSession, user: CurrentUser, course_code: str
) -> CourseMappingRead:
    return get_course_mapping(db, course_code)


@router.post("/mapping/seed", response_model=MappingSeedResult, status_code=201)
def seed_default_mapping(db: DbSession, user: CurrentUser) -> MappingSeedResult:
    _require_admin(user)
    return MappingSeedResult(**apply_mapping_seed(db))
