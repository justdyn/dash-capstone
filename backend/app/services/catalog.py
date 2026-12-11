"""Filter lists and threshold rows. No score math."""

from datetime import UTC, datetime

from fastapi import status
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.exceptions import AppException
from app.models.curriculum import Threshold
from app.models.simkur import AssessmentScore, ImportBatch, Student
from app.schemas.catalog import ImportedCourseRead


def list_imported_courses(db: Session) -> list[ImportedCourseRead]:
    courses: dict[str, ImportedCourseRead] = {}
    for code, name, semester in simkur_controller.imported_course_terms(db):
        if code not in courses:
            courses[code] = ImportedCourseRead(code=code, name=name, semesters=[])
        courses[code].semesters.append(semester)
    return list(courses.values())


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
        "latest_course": max(batches, key=lambda batch: (batch.created_at, str(batch.id))).course_code if batches else None,
        "latest_semester_key": max((b.semester_key for b in batches), default=0),
    }


def _ensure_global(db: Session) -> None:
    row = curriculum_controller.get_threshold(db, "global", None)
    if row is None:
        db.add(Threshold(scope="global", skor_min=66, proporsi_min=0.75, is_official=False))
        db.commit()


def list_thresholds(db: Session) -> list[dict]:
    _ensure_global(db)
    return [
        {
            "id": row.id,
            "scope": row.scope,
            "cpl_code": code,
            "skor_min": float(row.skor_min),
            "proporsi_min": float(row.proporsi_min),
            "is_official": bool(row.is_official),
            "note": row.note,
            "updated_by": row.updated_by,
            "updated_by_name": name or email,
            "updated_at": row.updated_at if row.updated_at.tzinfo else row.updated_at.replace(tzinfo=UTC),
        }
        for row, code, name, email in curriculum_controller.list_thresholds(db)
    ]


def upsert_threshold(db: Session, user_id, body: dict, *, commit: bool = True) -> dict:
    scope = body["scope"]
    cpl_id = None
    if scope == "cpl":
        code = body.get("cpl_code")
        if not code:
            raise AppException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Pilih CPL untuk menyimpan ambang khusus.")
        cpl = curriculum_controller.get_cpl_by_code(db, code)
        if cpl is None:
            raise AppException(status.HTTP_404_NOT_FOUND, "CPL tidak ditemukan. Pilih CPL dari daftar.")
        cpl_id = cpl.id
    row = curriculum_controller.get_threshold(db, scope, cpl_id, for_update=True)
    if row is None:
        row = Threshold(scope=scope, cpl_id=cpl_id)
        db.add(row)
    row.skor_min = body["skor_min"]
    row.proporsi_min = body["proporsi_min"]
    row.is_official = body.get("is_official", False)
    row.note = body.get("note")
    row.updated_by = user_id
    row.updated_at = datetime.now(UTC)
    if not commit:
        db.flush()
        return {"scope": scope, "cpl_code": body.get("cpl_code"), "skor_min": float(row.skor_min), "proporsi_min": float(row.proporsi_min)}
    db.commit()
    return next(item for item in list_thresholds(db) if item["id"] == row.id)
