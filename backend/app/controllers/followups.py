from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.curriculum import Cpl, Followup


def find_followups(
    db: Session,
    cpl: str | None,
    course: str | None,
    status: str | None,
    target: str | None,
    search: str | None,
) -> list[tuple[Followup, str]]:
    query = db.query(Followup, Cpl.code).join(Cpl, Cpl.id == Followup.cpl_id)
    if cpl:
        query = query.filter(Cpl.code == cpl)
    if course:
        query = query.filter(Followup.course_code == course)
    if status:
        query = query.filter(Followup.status == status)
    if target:
        query = query.filter(Followup.semester_target == target)
    if search:
        query = query.filter(
            or_(
                func.lower(Followup.pic).contains(search, autoescape=True),
                func.lower(Followup.tindakan).contains(search, autoescape=True),
            )
        )
    return query.order_by(Followup.created_at.desc(), Followup.id.desc()).all()


def get_followup(db: Session, followup_id: UUID) -> tuple[Followup, str] | None:
    return (
        db.query(Followup, Cpl.code)
        .join(Cpl, Cpl.id == Followup.cpl_id)
        .filter(Followup.id == followup_id)
        .first()
    )


def list_pics(db: Session) -> list[str]:
    return [item[0] for item in db.query(Followup.pic).distinct().order_by(Followup.pic).all()]


def list_targets(db: Session) -> list[str]:
    return [
        row[0]
        for row in db.query(Followup.semester_target, Followup.semester_target_key)
        .distinct()
        .order_by(Followup.semester_target_key.desc(), Followup.semester_target)
        .all()
    ]
