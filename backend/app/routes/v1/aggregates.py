from typing import Annotated

from fastapi import APIRouter, Query

from app.exceptions import AppException, ForbiddenError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.aggregates import (
    CourseCplSummary,
    RecomputeResult,
    StudentCplBreakdown,
    StudentPortfolio,
)
from app.services.cpl_aggregate import (
    DEFAULT_THRESHOLD_PERCENT,
    FORMULA_VERSION,
    get_course_cpl_summary,
    get_student_cpl_breakdown,
    get_student_portfolio,
)

router = APIRouter(tags=["aggregates"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise ForbiddenError()


@router.get("/aggregates/cpl", response_model=CourseCplSummary)
def course_cpl_aggregates(
    db: DbSession,
    user: CurrentUser,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
    threshold_percent: float = DEFAULT_THRESHOLD_PERCENT,
    angkatan: int | None = None,
    include_contributors: bool = False,
) -> CourseCplSummary:
    return CourseCplSummary(**get_course_cpl_summary(db, course_code, semester, threshold_percent, angkatan, include_contributors))


@router.get("/aggregates/students/{nim}", response_model=StudentCplBreakdown)
def student_cpl_aggregates(
    db: DbSession,
    user: CurrentUser,
    nim: str,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
) -> StudentCplBreakdown:
    result = get_student_cpl_breakdown(db, nim, course_code, semester)
    if not result:
        raise AppException(404, "Student or course data not found")
    if isinstance(result, dict) and result.get("_error") == "no_import_batch":
        raise AppException(404, "No import batch for this course")
    return StudentCplBreakdown(**result)


@router.get("/aggregates/students/{nim}/portfolio", response_model=StudentPortfolio)
def student_portfolio(
    db: DbSession,
    user: CurrentUser,
    nim: str,
    semester: str | None = None,
) -> StudentPortfolio:
    result = get_student_portfolio(db, nim, semester)
    if not result:
        raise AppException(404, "Student or course data not found")
    return StudentPortfolio(**result)


@router.post("/aggregates/recompute", response_model=RecomputeResult)
def recompute_aggregates(user: CurrentUser) -> RecomputeResult:
    _require_admin(user)
    return RecomputeResult(mode="on_read", formula_version=FORMULA_VERSION)
