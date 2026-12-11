from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import Response
from fastapi import File, UploadFile

from app.exceptions import AppException
from app.routes.deps import CurrentUser, DbSession
from app.schemas.curriculum_map import CourseMeta, CourseMetaPatch, CplMapResp
from app.services.curriculum_map import build_cpl_map, export_cpl_map, update_course_meta
from app.services.curriculum_mapping_import import apply_mapping_import, mapping_template, preview_mapping

router = APIRouter(tags=["curriculum"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise AppException(403, "Hubungi admin prodi untuk mengimpor pemetaan.")


@router.get("/curriculum/mapping/template")
def get_mapping_template(user: CurrentUser) -> Response:
    _require_admin(user)
    return Response(mapping_template(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": 'attachment; filename="pemetaan-template.xlsx"'})


@router.post("/curriculum/mapping/preview")
def preview_mapping_upload(db: DbSession, user: CurrentUser, file: Annotated[UploadFile, File()]) -> dict:
    _require_admin(user)
    result = preview_mapping(db, file.file.read(), file.filename or "upload.xlsx")
    result.pop("payload", None)
    return result


@router.post("/curriculum/mapping", status_code=201)
def apply_mapping_upload(db: DbSession, user: CurrentUser, file: Annotated[UploadFile, File()]) -> dict:
    _require_admin(user)
    preview = preview_mapping(db, file.file.read(), file.filename or "upload.xlsx")
    if preview["errors"]:
        raise AppException(422, "; ".join(preview["errors"]))
    return apply_mapping_import(db, user.id, preview)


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
