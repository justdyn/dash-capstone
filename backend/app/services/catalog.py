"""Filter lists and threshold rows. No score math."""

from fastapi import status
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.exceptions import AppException
from app.models.curriculum import Threshold
from app.models.simkur import AssessmentScore, ImportBatch, Student


def list_filters(db: Session) -> dict:
    batches = (
        db.query(ImportBatch)
        .filter(ImportBatch.status == "success")
        .all()
    )
    semesters = [label for _, label in sorted({(b.semester_key, b.semester) for b in batches})]
    classes = sorted({b.class_section for b in batches if b.class_section})
    years = (
        db.query(Student.angkatan)
        .join(AssessmentScore, AssessmentScore.student_id == Student.id)
        .join(ImportBatch, AssessmentScore.import_batch_id == ImportBatch.id)
        .filter(ImportBatch.status == "success", Student.angkatan.isnot(None))
        .distinct()
        .all()
    )
    return {
        "semesters": semesters,
        "classes": classes,
        "angkatan": sorted(year for (year,) in years if year is not None),
        "courses": sorted({b.course_code for b in batches}),
    }


def _ensure_global(db: Session) -> None:
    row = db.query(Threshold).filter(Threshold.scope == "global").first()
    if row is None:
        db.add(Threshold(scope="global", skor_min=66, proporsi_min=0.75, is_official=False))
        db.commit()


def list_thresholds(db: Session) -> list[dict]:
    _ensure_global(db)
    rows = db.query(Threshold).all()
    cpls = {c.id: c.code for c in curriculum_controller.list_cpls(db)}
    return [
        {
            "id": row.id,
            "scope": row.scope,
            "cpl_code": cpls.get(row.cpl_id) if row.cpl_id else None,
            "skor_min": float(row.skor_min),
            "proporsi_min": float(row.proporsi_min),
            "is_official": bool(row.is_official),
            "note": row.note,
        }
        for row in rows
    ]


def upsert_threshold(db: Session, user_id, body: dict) -> dict:
    scope = body["scope"]
    cpl_id = None
    if scope == "cpl":
        code = body.get("cpl_code")
        if not code:
            raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, "cpl_code is required")
        cpl = curriculum_controller.get_cpl_by_code(db, code)
        if cpl is None:
            raise AppException(status.HTTP_404_NOT_FOUND, "CPL not found")
        cpl_id = cpl.id
    query = db.query(Threshold).filter(Threshold.scope == scope)
    query = query.filter(Threshold.cpl_id.is_(None) if cpl_id is None else Threshold.cpl_id == cpl_id)
    row = query.first()
    if row is None:
        row = Threshold(scope=scope, cpl_id=cpl_id)
        db.add(row)
    row.skor_min = body["skor_min"]
    row.proporsi_min = body["proporsi_min"]
    row.is_official = body.get("is_official", False)
    row.note = body.get("note")
    row.updated_by = user_id
    db.commit()
    db.refresh(row)
    return list_thresholds(db)[[item["id"] for item in list_thresholds(db)].index(row.id)]
