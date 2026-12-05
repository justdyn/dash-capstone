from typing import Annotated

from fastapi import APIRouter, Query

from app.exceptions import AppException, ForbiddenError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.aggregates import (
    ClassSheetResp,
    CourseCplSummary,
    DistributionResp,
    MetricsResp,
    ProgramResp,
    ProgramTrendPoint,
    RecomputeResult,
    SensitivityResp,
    StudentCplBreakdown,
    StudentPortfolio,
    StudentListResp,
    TrendPoint,
    Contributor,
)
from app.services.cpl_program import get_program, get_program_trend
from app.services.class_sheet_metrics import from_import as class_sheet_from_import
from app.services.cpl_aggregate import (
    DEFAULT_THRESHOLD_PERCENT,
    FORMULA_VERSION,
    get_course_cpl_summary,
    get_student_cpl_breakdown,
    get_student_portfolio,
    list_students as list_students_service,
)
from app.services.cpl_metrics import (
    get_contributors,
    get_distribution,
    get_metrics,
    get_sensitivity,
    get_trend,
)

router = APIRouter(tags=["aggregates"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise ForbiddenError()


@router.get("/aggregates/metrics", response_model=MetricsResp)
def course_metrics(
    db: DbSession,
    user: CurrentUser,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
    class_section: str | None = None,
    angkatan: int | None = None,
    skor_min: float | None = None,
    proporsi_min: float | None = None,
) -> MetricsResp:
    return MetricsResp(
        **get_metrics(
            db, course_code, semester, class_section, angkatan, skor_min, proporsi_min
        )
    )


@router.get("/aggregates/metrics/trend", response_model=list[TrendPoint])
def course_metrics_trend(
    db: DbSession,
    user: CurrentUser,
    course_code: Annotated[str, Query(min_length=1)],
    class_section: str | None = None,
    angkatan: int | None = None,
    skor_min: float | None = None,
    proporsi_min: float | None = None,
) -> list[TrendPoint]:
    return [
        TrendPoint(**row)
        for row in get_trend(
            db, course_code, class_section, angkatan, skor_min, proporsi_min
        )
    ]


@router.get("/aggregates/cpl/{cpl_code}/contributors", response_model=list[Contributor])
def cpl_contributors(
    db: DbSession,
    user: CurrentUser,
    cpl_code: str,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
    class_section: str | None = None,
    angkatan: int | None = None,
    skor_min: float | None = None,
    proporsi_min: float | None = None,
) -> list[Contributor]:
    return [
        Contributor(**row)
        for row in get_contributors(
            db,
            course_code,
            cpl_code,
            semester,
            class_section,
            angkatan,
            skor_min,
            proporsi_min,
        )
    ]


@router.get("/aggregates/cpl/{cpl_code}/distribution", response_model=DistributionResp)
def cpl_distribution(
    db: DbSession,
    user: CurrentUser,
    cpl_code: str,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
    class_section: str | None = None,
    angkatan: int | None = None,
) -> DistributionResp:
    return DistributionResp(
        **get_distribution(db, course_code, cpl_code, semester, class_section, angkatan)
    )


@router.get("/aggregates/cpl/{cpl_code}/sensitivity", response_model=SensitivityResp)
def cpl_sensitivity(
    db: DbSession,
    user: CurrentUser,
    cpl_code: str,
    course_code: Annotated[str, Query(min_length=1)],
    class_section: str | None = None,
    angkatan: int | None = None,
) -> SensitivityResp:
    return SensitivityResp(
        **get_sensitivity(db, course_code, cpl_code, class_section, angkatan)
    )


@router.get("/aggregates/program", response_model=ProgramResp)
def program_metrics(
    db: DbSession,
    user: CurrentUser,
    semester: str | None = None,
    angkatan: int | None = None,
    skor_min: Annotated[float | None, Query(ge=0, le=100)] = None,
    proporsi_min: Annotated[float | None, Query(ge=0, le=1)] = None,
) -> ProgramResp:
    return ProgramResp(**get_program(db, semester, angkatan, skor_min, proporsi_min))


@router.get("/aggregates/program/trend", response_model=list[ProgramTrendPoint])
def program_trend(
    db: DbSession,
    user: CurrentUser,
    angkatan: int | None = None,
    skor_min: Annotated[float | None, Query(ge=0, le=100)] = None,
    proporsi_min: Annotated[float | None, Query(ge=0, le=1)] = None,
) -> list[ProgramTrendPoint]:
    return [ProgramTrendPoint(**p) for p in get_program_trend(db, angkatan, skor_min, proporsi_min)]


@router.get("/aggregates/class-sheet", response_model=ClassSheetResp)
def class_sheet(
    db: DbSession,
    user: CurrentUser,
    course_code: Annotated[str, Query(min_length=1)],
    semester: str | None = None,
    class_section: str | None = None,
) -> ClassSheetResp:
    result = class_sheet_from_import(db, course_code, semester, class_section)
    if result is None:
        raise AppException(404, "No import batch for this course")
    return ClassSheetResp(**result)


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


@router.get("/students", response_model=StudentListResp)
def list_students(
    db: DbSession,
    user: CurrentUser,
    angkatan: int | None = Query(None),
    q: str | None = Query(None),
) -> StudentListResp:
    students_out = list_students_service(db, angkatan=angkatan, q=q)
    return StudentListResp(students=students_out)


@router.post("/aggregates/recompute", response_model=RecomputeResult)
def recompute_aggregates(user: CurrentUser) -> RecomputeResult:
    _require_admin(user)
    return RecomputeResult(mode="on_read", formula_version=FORMULA_VERSION)
