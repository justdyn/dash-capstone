from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    JSON,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin


class Course(Base, UUIDMixin):
    __tablename__ = "courses"

    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Student(Base, UUIDMixin):
    __tablename__ = "students"

    nim: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)


class AssessmentComponent(Base, UUIDMixin):
    __tablename__ = "assessment_components"

    course_id: Mapped[UUID] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    simkur_code: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str | None] = mapped_column(String(255), nullable=True)
    weight: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    sub_cpmk_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("sub_cpmks.id", ondelete="SET NULL"), nullable=True, index=True
    )

    __table_args__ = (
        UniqueConstraint("course_id", "simkur_code", name="uq_component_course_simkur"),
    )


class ImportBatch(Base, UUIDMixin):
    __tablename__ = "import_batches"

    course_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True
    )
    course_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    semester: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    class_section: Mapped[str | None] = mapped_column(String(16), nullable=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="success")
    student_count: Mapped[int] = mapped_column(nullable=False, default=0)
    component_count: Mapped[int] = mapped_column(nullable=False, default=0)
    created_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    errors_json: Mapped[list | None] = mapped_column(JSON, nullable=True)


class AssessmentScore(Base, UUIDMixin):
    __tablename__ = "assessment_scores"

    student_id: Mapped[UUID] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    component_id: Mapped[UUID] = mapped_column(
        ForeignKey("assessment_components.id", ondelete="CASCADE"), nullable=False, index=True
    )
    import_batch_id: Mapped[UUID] = mapped_column(
        ForeignKey("import_batches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    score: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
