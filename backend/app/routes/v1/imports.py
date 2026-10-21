import uuid
from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile

from app.controllers.simkur import simkur_controller
from app.exceptions import ForbiddenError, UserNotFoundError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.simkur import ImportBatchRead
from app.services.simkur_import import delete_import_batch, run_simkur_import

router = APIRouter(prefix="/imports", tags=["imports"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise ForbiddenError()


@router.post("/simkur", response_model=ImportBatchRead, status_code=201)
def upload_simkur_import(
    db: DbSession,
    user: CurrentUser,
    file: Annotated[UploadFile, File()],
    semester: Annotated[str, Form(min_length=1)],
    course_code: Annotated[str | None, Form()] = None,
    class_section: Annotated[str | None, Form()] = None,
) -> ImportBatchRead:
    _require_admin(user)
    return run_simkur_import(
        db,
        file.file.read(),
        file.filename or "upload.xlsx",
        semester.strip(),
        (course_code or "").strip() or None,
        (class_section or "").strip() or None,
        user.id,
    )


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
        raise UserNotFoundError()
    return batch


@router.get("/{batch_id}/errors")
def get_import_errors(db: DbSession, user: CurrentUser, batch_id: uuid.UUID) -> dict:
    batch = simkur_controller.get_batch(db, batch_id)
    if batch is None:
        raise UserNotFoundError()
    return {"batch_id": str(batch.id), "status": batch.status, "errors": batch.errors_json or []}
