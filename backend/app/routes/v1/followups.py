import uuid

from fastapi import APIRouter, Query

from app.exceptions import AppException
from app.routes.deps import CurrentUser, DbSession
from app.schemas.followups import (
    EvaluationRead,
    FollowupFormOptions,
    FollowupPatch,
    FollowupRead,
    FollowupWrite,
)
from app.services.followup_options import get_form_options
from app.services.followups import (
    create_followup,
    delete_followup,
    evaluate_followup,
    list_followups,
    update_followup,
)

router = APIRouter(tags=["followups"])


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise AppException(403, "Hubungi admin prodi untuk mengubah tindak lanjut.")


@router.get("/followups", response_model=list[FollowupRead])
def get_followups(
    db: DbSession,
    user: CurrentUser,
    cpl: str | None = None,
    course: str | None = None,
    status: str | None = Query(default=None),
    target: str | None = None,
    q: str | None = None,
    include_evaluation: bool = False,
) -> list[FollowupRead]:
    return [
        FollowupRead(**row)
        for row in list_followups(db, cpl, course, status, target, q, include_evaluation)
    ]


@router.get("/followups/form-options", response_model=FollowupFormOptions)
def get_followup_form_options(
    db: DbSession,
    user: CurrentUser,
    course_code: str | None = None,
    cpl_code: str | None = None,
    semester: str | None = None,
) -> FollowupFormOptions:
    return FollowupFormOptions(**get_form_options(db, course_code, cpl_code, semester))


@router.post("/followups", response_model=FollowupRead, status_code=201)
def post_followup(db: DbSession, user: CurrentUser, body: FollowupWrite) -> FollowupRead:
    _require_admin(user)
    return FollowupRead(**create_followup(db, user.id, body.model_dump()))


@router.get("/followups/{followup_id}/evaluation", response_model=EvaluationRead)
def get_evaluation(db: DbSession, user: CurrentUser, followup_id: uuid.UUID) -> EvaluationRead:
    return EvaluationRead(**evaluate_followup(db, followup_id))


@router.patch("/followups/{followup_id}", response_model=FollowupRead)
def patch_followup(
    db: DbSession, user: CurrentUser, followup_id: uuid.UUID, body: FollowupPatch
) -> FollowupRead:
    _require_admin(user)
    return FollowupRead(**update_followup(db, followup_id, body.model_dump(exclude_unset=True)))


@router.delete("/followups/{followup_id}", status_code=204)
def remove_followup(db: DbSession, user: CurrentUser, followup_id: uuid.UUID) -> None:
    _require_admin(user)
    delete_followup(db, followup_id)
