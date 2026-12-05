import uuid
from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile

from app.controllers.simkur import simkur_controller
from app.exceptions import AppException, ForbiddenError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.simkur import (
    ImportBatchRead,
    ImportMappingStatus,
    ImportPreviewRead,
    ImportResultRead,
)
from app.services.simkur_import import (
    batch_mapping_status,
    delete_import_batch,
    parse_weight_form,
    preview_simkur_workbook,
    run_simkur_import,
)

router = APIRouter(prefix="/imports", tags=["imports"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise ForbiddenError()


@router.post("/simkur", response_model=ImportResultRead, status_code=201)
def upload_simkur_import(
    db: DbSession,
    user: CurrentUser,
    file: Annotated[UploadFile, File()],
    semester: Annotated[str, Form(min_length=1)],
    angkatan: Annotated[int, Form()],
    course_code: Annotated[str | None, Form()] = None,
    class_section: Annotated[str | None, Form()] = None,
    course_name: Annotated[str | None, Form()] = None,
    weights: Annotated[str, Form()] = "",
) -> ImportResultRead:
    _require_admin(user)
    batch = run_simkur_import(
        db,
        file.file.read(),
        file.filename or "upload.xlsx",
        semester.strip(),
        (course_code or "").strip() or None,
        (class_section or "").strip() or None,
        user.id,
        (course_name or "").strip() or None,
        parse_weight_form(weights),
        angkatan,
    )
    return ImportResultRead(
        **ImportBatchRead.model_validate(batch).model_dump(),
        **batch_mapping_status(db, batch),
        students=getattr(batch, "student_summary", {}),
    )


@router.post("/simkur/preview", response_model=ImportPreviewRead)
def preview_simkur_import(
    user: CurrentUser,
    file: Annotated[UploadFile, File()],
) -> dict:
    _require_admin(user)
    return preview_simkur_workbook(file.file.read())


@router.get("", response_model=list[ImportBatchRead])
def list_imports(db: DbSession, user: CurrentUser) -> list[ImportBatchRead]:
    return simkur_controller.list_batches(db)


@router.delete("/{batch_id}", status_code=204)
def delete_import(db: DbSession, user: CurrentUser, batch_id: uuid.UUID) -> None:
    _require_admin(user)
    delete_import_batch(db, batch_id)


@router.get("/{batch_id}", response_model=ImportBatchRead)
def get_import(db: DbSession, user: CurrentUser, batch_id: uuid.UUID) -> ImportBatchRead:
    batch = simkur_controller.get_batch(db, batch_id)
    if batch is None:
        raise AppException(404, "Import batch not found")
    return batch


@router.get("/{batch_id}/mapping-status", response_model=ImportMappingStatus)
def get_import_mapping_status(db: DbSession, user: CurrentUser, batch_id: uuid.UUID) -> dict:
    batch = simkur_controller.get_batch(db, batch_id)
    if batch is None:
        raise AppException(404, "Import batch not found")
    return batch_mapping_status(db, batch)


@router.get("/{batch_id}/errors")
def get_import_errors(db: DbSession, user: CurrentUser, batch_id: uuid.UUID) -> dict:
    batch = simkur_controller.get_batch(db, batch_id)
    if batch is None:
        raise AppException(404, "Import batch not found")
    return {"batch_id": str(batch.id), "status": batch.status, "errors": batch.errors_json or []}
