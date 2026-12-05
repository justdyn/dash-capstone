from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import Response

from app.exceptions import AppException
from app.routes.deps import CurrentUser, DbSession
from app.schemas.curriculum_map import CourseMeta, CourseMetaPatch, CplMapResp
from app.services.curriculum_map import build_cpl_map, export_cpl_map, update_course_meta

router = APIRouter(tags=["curriculum"])


@router.get("/curriculum/cpl-map", response_model=CplMapResp)
def get_cpl_map(db: DbSession, user: CurrentUser) -> CplMapResp:
    return CplMapResp(**build_cpl_map(db))


@router.get("/curriculum/cpl-map/export")
def get_cpl_map_export(
    db: DbSession, user: CurrentUser, format: Annotated[str, Query(pattern="^(csv|xlsx)$")] = "xlsx"
) -> Response:
    payload, media, name = export_cpl_map(db, format)
    return Response(content=payload, media_type=media, headers={"Content-Disposition": f'attachment; filename="{name}"'})


@router.patch("/curriculum/courses/{code}", response_model=CourseMeta)
def patch_course(db: DbSession, user: CurrentUser, code: str, body: CourseMetaPatch) -> CourseMeta:
    if user.role != "admin":
        raise AppException(403, "Hubungi admin prodi untuk mengubah data mata kuliah.")
    return CourseMeta(**update_course_meta(db, code, body.model_dump(exclude_unset=True)))
