from uuid import UUID

from sqlalchemy.orm import Session

from app.models.curriculum import (
    Cpl,
    Cpmk,
    CpmkCplLink,
    CourseCpmkLink,
    SubCpmk,
    Threshold,
)
from app.models.simkur import AssessmentComponent, Course
from app.models.user import User


class CurriculumController:
    def replace_course_mapping(self, db: Session, course_id: UUID) -> None:
        db.query(AssessmentComponent).filter(AssessmentComponent.course_id == course_id).update({AssessmentComponent.sub_cpmk_id: None})
        cpmk_ids = self.list_course_cpmk_ids(db, course_id)
        db.query(CourseCpmkLink).filter(CourseCpmkLink.course_id == course_id).delete(synchronize_session=False)
        for cpmk_id in cpmk_ids:
            if db.query(CourseCpmkLink).filter(CourseCpmkLink.cpmk_id == cpmk_id).first() is None:
                db.query(SubCpmk).filter(SubCpmk.cpmk_id == cpmk_id).delete(synchronize_session=False)
                db.query(CpmkCplLink).filter(CpmkCplLink.cpmk_id == cpmk_id).delete(synchronize_session=False)
                db.query(Cpmk).filter(Cpmk.id == cpmk_id).delete(synchronize_session=False)

    def list_cpls(self, db: Session) -> list[Cpl]:
        return db.query(Cpl).order_by(Cpl.code).all()

    def get_cpl_by_code(self, db: Session, code: str) -> Cpl | None:
        return db.query(Cpl).filter(Cpl.code == code).first()

    def get_cpmk_by_code(self, db: Session, code: str) -> Cpmk | None:
        return db.query(Cpmk).filter(Cpmk.code == code).first()

    def get_sub_by_code(self, db: Session, cpmk_id: UUID, code: str) -> SubCpmk | None:
        return (
            db.query(SubCpmk)
            .filter(SubCpmk.cpmk_id == cpmk_id, SubCpmk.code == code)
            .first()
        )

    def upsert_cpl(self, db: Session, code: str, title: str) -> Cpl:
        row = self.get_cpl_by_code(db, code)
        if row is None:
            row = Cpl(code=code, title=title)
            db.add(row)
        else:
            row.title = title
        return row

    def upsert_cpmk(self, db: Session, code: str, title: str) -> Cpmk:
        row = self.get_cpmk_by_code(db, code)
        if row is None:
            row = Cpmk(code=code, title=title)
            db.add(row)
        else:
            row.title = title
        return row

    def upsert_cpmk_cpl(
        self, db: Session, cpmk_id: UUID, cpl_id: UUID, weight: float | None
    ) -> CpmkCplLink:
        row = (
            db.query(CpmkCplLink)
            .filter(CpmkCplLink.cpmk_id == cpmk_id, CpmkCplLink.cpl_id == cpl_id)
            .first()
        )
        if row is None:
            row = CpmkCplLink(cpmk_id=cpmk_id, cpl_id=cpl_id, weight=weight)
            db.add(row)
        else:
            row.weight = weight
        return row

    def upsert_course_cpmk(self, db: Session, course_id: UUID, cpmk_id: UUID) -> CourseCpmkLink:
        row = (
            db.query(CourseCpmkLink)
            .filter(
                CourseCpmkLink.course_id == course_id,
                CourseCpmkLink.cpmk_id == cpmk_id,
            )
            .first()
        )
        if row is None:
            row = CourseCpmkLink(course_id=course_id, cpmk_id=cpmk_id)
            db.add(row)
        return row

    def upsert_sub_cpmk(
        self,
        db: Session,
        cpmk_id: UUID,
        code: str,
        title: str,
        simkur_code: str | None,
    ) -> SubCpmk:
        row = self.get_sub_by_code(db, cpmk_id, code)
        if row is None:
            row = SubCpmk(cpmk_id=cpmk_id, code=code, title=title, simkur_code=simkur_code)
            db.add(row)
        else:
            row.title = title
            row.simkur_code = simkur_code
        return row

    def link_components_to_sub_cpmks(
        self, db: Session, course_id: UUID, extra: dict[str, UUID] | None = None
    ) -> int:
        subs = (
            db.query(SubCpmk)
            .join(Cpmk, SubCpmk.cpmk_id == Cpmk.id)
            .join(CourseCpmkLink, CourseCpmkLink.cpmk_id == Cpmk.id)
            .filter(
                CourseCpmkLink.course_id == course_id,
                SubCpmk.simkur_code.isnot(None),
            )
            .all()
        )
        by_simkur = {s.simkur_code: s for s in subs if s.simkur_code}
        extra = extra or {}
        linked = 0
        for comp in (
            db.query(AssessmentComponent).filter(AssessmentComponent.course_id == course_id).all()
        ):
            sub = by_simkur.get(comp.simkur_code)
            target = sub.id if sub is not None else extra.get(comp.simkur_code)
            if target is None:
                continue
            comp.sub_cpmk_id = target
            linked += 1
        return linked

    def get_course_by_code(self, db: Session, course_code: str, *, for_update: bool = False) -> Course | None:
        query = db.query(Course).filter(Course.code == course_code)
        return (query.with_for_update() if for_update else query).first()

    def list_course_cpmk_ids(self, db: Session, course_id: UUID) -> list[UUID]:
        rows = (
            db.query(CourseCpmkLink.cpmk_id)
            .filter(CourseCpmkLink.course_id == course_id)
            .all()
        )
        return [r[0] for r in rows]

    def list_cpmks_by_ids(self, db: Session, cpmk_ids: list[UUID]) -> list[Cpmk]:
        if not cpmk_ids:
            return []
        return db.query(Cpmk).filter(Cpmk.id.in_(cpmk_ids)).order_by(Cpmk.code).all()

    def list_cpl_links_for_cpmks(self, db: Session, cpmk_ids: list[UUID]) -> list[CpmkCplLink]:
        if not cpmk_ids:
            return []
        return db.query(CpmkCplLink).filter(CpmkCplLink.cpmk_id.in_(cpmk_ids)).all()

    def list_sub_cpmks_for_cpmks(self, db: Session, cpmk_ids: list[UUID]) -> list[SubCpmk]:
        if not cpmk_ids:
            return []
        return (
            db.query(SubCpmk)
            .filter(SubCpmk.cpmk_id.in_(cpmk_ids))
            .order_by(SubCpmk.code)
            .all()
        )

    def get_cpls_by_ids(self, db: Session, cpl_ids: list[UUID]) -> list[Cpl]:
        if not cpl_ids:
            return []
        return db.query(Cpl).filter(Cpl.id.in_(cpl_ids)).all()

    def cpl_map_rows(self, db: Session) -> list:
        """(cpl_code, cpl_title, cpmk_code, cpmk_title, course) for every CPL–CPMK–course link."""
        return (
            db.query(Cpl.code, Cpl.title, Cpmk.code, Cpmk.title, Course)
            .join(CpmkCplLink, CpmkCplLink.cpl_id == Cpl.id)
            .join(Cpmk, Cpmk.id == CpmkCplLink.cpmk_id)
            .join(CourseCpmkLink, CourseCpmkLink.cpmk_id == Cpmk.id)
            .join(Course, Course.id == CourseCpmkLink.course_id)
            .order_by(Cpl.code, Cpmk.code, Course.code)
            .all()
        )

    def list_courses(self, db: Session) -> list[Course]:
        return db.query(Course).order_by(Course.code).all()

    def get_threshold(self, db: Session, scope: str, cpl_id: UUID | None, *, for_update: bool = False) -> Threshold | None:
        query = db.query(Threshold).filter(Threshold.scope == scope, Threshold.cpl_id == cpl_id)
        return (query.with_for_update() if for_update else query).first()

    def list_thresholds(self, db: Session) -> list:
        return (
            db.query(Threshold, Cpl.code, User.full_name, User.email)
            .outerjoin(Cpl, Cpl.id == Threshold.cpl_id)
            .outerjoin(User, User.id == Threshold.updated_by)
            .order_by(Threshold.scope.desc(), Cpl.code)
            .all()
        )


curriculum_controller = CurriculumController()
