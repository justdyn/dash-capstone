from fastapi import APIRouter

from app.exceptions import AppException
from app.routes.deps import CurrentUser, DbSession
from app.schemas.catalog import FiltersRead, ImportedCourseRead, ThresholdRead, ThresholdUpsert
from app.services.catalog import list_filters, list_imported_courses, list_thresholds, upsert_threshold

router = APIRouter(tags=["catalog"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise AppException(403, "Hubungi admin prodi untuk mengubah ambang.")


@router.get("/filters", response_model=FiltersRead)
def get_filters(db: DbSession, user: CurrentUser) -> FiltersRead:
    return FiltersRead(**list_filters(db))


@router.get("/courses", response_model=list[ImportedCourseRead])
def get_courses(db: DbSession, user: CurrentUser) -> list[ImportedCourseRead]:
    return list_imported_courses(db)


@router.get("/thresholds", response_model=list[ThresholdRead])
def get_thresholds(db: DbSession, user: CurrentUser) -> list[ThresholdRead]:
    return [ThresholdRead(**row) for row in list_thresholds(db)]


@router.put("/thresholds", response_model=ThresholdRead)
def put_threshold(db: DbSession, user: CurrentUser, body: ThresholdUpsert) -> ThresholdRead:
    _require_admin(user)
    return ThresholdRead(**upsert_threshold(db, user.id, body.model_dump()))
