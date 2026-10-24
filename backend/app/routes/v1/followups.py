import uuid

from fastapi import APIRouter, Query

from app.exceptions import ForbiddenError
from app.routes.deps import CurrentUser, DbSession
from app.schemas.followups import EvaluationRead, FollowupPatch, FollowupRead, FollowupWrite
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
        raise ForbiddenError()


@router.get("/followups", response_model=list[FollowupRead])
def get_followups(
    db: DbSession,
    user: CurrentUser,
    cpl: str | None = None,
    course: str | None = None,
    status: str | None = Query(default=None),
) -> list[FollowupRead]:
    return [FollowupRead(**row) for row in list_followups(db, cpl, course, status)]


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
