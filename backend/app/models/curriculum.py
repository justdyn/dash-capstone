from uuid import UUID

from sqlalchemy import ForeignKey, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin


class Cpl(Base, UUIDMixin):
    __tablename__ = "cpls"

    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(512), nullable=False)


class Cpmk(Base, UUIDMixin):
    __tablename__ = "cpmks"

    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(512), nullable=False)


class CpmkCplLink(Base, UUIDMixin):
    __tablename__ = "cpmk_cpl_links"

    cpmk_id: Mapped[UUID] = mapped_column(
        ForeignKey("cpmks.id", ondelete="CASCADE"), nullable=False, index=True
    )
    cpl_id: Mapped[UUID] = mapped_column(
        ForeignKey("cpls.id", ondelete="CASCADE"), nullable=False, index=True
    )
    weight: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)

    __table_args__ = (UniqueConstraint("cpmk_id", "cpl_id", name="uq_cpmk_cpl"),)


class CourseCpmkLink(Base, UUIDMixin):
    __tablename__ = "course_cpmk_links"

    course_id: Mapped[UUID] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    cpmk_id: Mapped[UUID] = mapped_column(
        ForeignKey("cpmks.id", ondelete="CASCADE"), nullable=False, index=True
    )

    __table_args__ = (UniqueConstraint("course_id", "cpmk_id", name="uq_course_cpmk"),)


class SubCpmk(Base, UUIDMixin):
    __tablename__ = "sub_cpmks"

    cpmk_id: Mapped[UUID] = mapped_column(
        ForeignKey("cpmks.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    simkur_code: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)

    __table_args__ = (UniqueConstraint("cpmk_id", "code", name="uq_sub_cpmk_cpmk_code"),)
