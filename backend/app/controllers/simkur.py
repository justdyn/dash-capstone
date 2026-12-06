from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.simkur import (
    AssessmentComponent,
    AssessmentScore,
    Course,
    ImportBatch,
    Student,
)


class SimkurController:
    """Pure DB access for the Sim Kur import slice. No business logic, no commit —
    the service owns the transaction."""

    # courses
    def get_course_by_code(self, db: Session, code: str) -> Course | None:
        return db.query(Course).filter(Course.code == code).first()

    def create_course(self, db: Session, code: str, name: str | None) -> Course:
        course = Course(code=code, name=name)
        db.add(course)
        return course

    # students
    def get_students_by_nim(self, db: Session, nims: list[str]) -> dict[str, Student]:
        if not nims:
            return {}
        rows = db.query(Student).filter(Student.nim.in_(nims)).all()
        return {s.nim: s for s in rows}

    def create_student(self, db: Session, nim: str, name: str | None) -> Student:
        student = Student(nim=nim, name=name)
        db.add(student)
        return student

    # components
    def get_components_by_course(self, db: Session, course_id) -> dict[str, AssessmentComponent]:
        rows = (
            db.query(AssessmentComponent)
            .filter(AssessmentComponent.course_id == course_id)
            .all()
        )
        return {c.simkur_code: c for c in rows}

    def create_component(
        self, db: Session, course_id, simkur_code: str, label: str | None, weight: float | None
    ) -> AssessmentComponent:
        comp = AssessmentComponent(
            course_id=course_id, simkur_code=simkur_code, label=label, weight=weight
        )
        db.add(comp)
        return comp

    # batches
    def get_batch(self, db: Session, batch_id) -> ImportBatch | None:
        return db.query(ImportBatch).filter(ImportBatch.id == batch_id).first()

    def list_batches(self, db: Session) -> list[ImportBatch]:
        return db.query(ImportBatch).order_by(ImportBatch.created_at.desc()).all()

    def get_batches_by_key(
        self, db: Session, course_code: str, semester: str, class_section: str | None
    ) -> list[ImportBatch]:
        return (
            db.query(ImportBatch)
            .filter(
                ImportBatch.course_code == course_code,
                ImportBatch.semester == semester,
                ImportBatch.class_section == class_section,  # None → IS NULL
            )
            .all()
        )

    def create_batch(self, db: Session, **fields) -> ImportBatch:
        batch = ImportBatch(**fields)
        db.add(batch)
        return batch

    def delete_scores_of_batches(self, db: Session, batch_ids: list) -> None:
        if not batch_ids:
            return
        db.query(AssessmentScore).filter(
            AssessmentScore.import_batch_id.in_(batch_ids)
        ).delete(synchronize_session=False)

    def class_sheet_rows(self, db: Session, batch_id) -> list:
        return (
            db.query(
                Student.nim,
                Student.name,
                AssessmentComponent.simkur_code,
                AssessmentComponent.label,
                AssessmentComponent.weight,
                AssessmentScore.score,
            )
            .join(Student, AssessmentScore.student_id == Student.id)
            .join(AssessmentComponent, AssessmentScore.component_id == AssessmentComponent.id)
            .filter(AssessmentScore.import_batch_id == batch_id)
            .all()
        )

    def imported_course_codes(self, db: Session, semester: str | None = None) -> list[str]:
        query = db.query(ImportBatch.course_code).filter(ImportBatch.status == "success")
        if semester:
            query = query.filter(ImportBatch.semester == semester)
        return sorted({row[0] for row in query.distinct().all()})

    def imported_course_terms(self, db: Session) -> list[tuple[str, str | None, str]]:
        return (
            db.query(Course.code, Course.name, ImportBatch.semester)
            .join(ImportBatch, ImportBatch.course_code == Course.code)
            .filter(ImportBatch.status == "success")
            .group_by(Course.code, Course.name, ImportBatch.semester)
            .order_by(Course.code, func.min(ImportBatch.semester_key), ImportBatch.semester)
            .all()
        )

    def imported_semesters(self, db: Session) -> list[tuple[str, int]]:
        rows = db.query(ImportBatch.semester, ImportBatch.semester_key).filter(ImportBatch.status == "success").distinct().all()
        return sorted({(r[0], r[1]) for r in rows}, key=lambda r: r[1])

    def imported_course_semesters(self, db: Session) -> list[tuple[str, str, int]]:
        return (
            db.query(ImportBatch.course_code, ImportBatch.semester, ImportBatch.semester_key)
            .filter(ImportBatch.status == "success")
            .distinct()
            .order_by(ImportBatch.semester_key.desc(), ImportBatch.semester)
            .all()
        )


simkur_controller = SimkurController()
