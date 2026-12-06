from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin


class Cpl(Base, UUIDMixin):
    __tablename__ = "cpls"

    code: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)

    __table_args__ = (UniqueConstraint("code", name="uq_cpls_code"),)


class Cpmk(Base, UUIDMixin):
    __tablename__ = "cpmks"

    code: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)

    __table_args__ = (UniqueConstraint("code", name="uq_cpmks_code"),)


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


class Threshold(Base, UUIDMixin):
    __tablename__ = "thresholds"

    scope: Mapped[str] = mapped_column(String(16), nullable=False)
    cpl_id: Mapped[UUID | None] = mapped_column(ForeignKey("cpls.id", ondelete="CASCADE"), nullable=True)
    skor_min: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    proporsi_min: Mapped[float] = mapped_column(Numeric(4, 3), nullable=False)
    is_official: Mapped[bool] = mapped_column(nullable=False, default=False, server_default="0")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    __table_args__ = (
        UniqueConstraint("scope", "cpl_id", name="uq_thresholds_scope_cpl"),
        Index(
            "uq_thresholds_global",
            "scope",
            unique=True,
            sqlite_where=text("scope = 'global'"),
            postgresql_where=text("scope = 'global'"),
        ),
        CheckConstraint("scope IN ('global', 'cpl')", name="ck_thresholds_scope"),
        CheckConstraint("skor_min >= 0 AND skor_min <= 100", name="ck_thresholds_skor"),
        CheckConstraint("proporsi_min >= 0 AND proporsi_min <= 1", name="ck_thresholds_proporsi"),
    )


class Followup(Base, UUIDMixin):
    __tablename__ = "followups"

    cpl_id: Mapped[UUID] = mapped_column(ForeignKey("cpls.id", ondelete="CASCADE"), nullable=False)
    course_code: Mapped[str] = mapped_column(String(32), nullable=False)
    sub_cpmk_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    semester: Mapped[str] = mapped_column(String(32), nullable=False)
    tindakan: Mapped[str] = mapped_column(Text, nullable=False)
    pic: Mapped[str] = mapped_column(Text, nullable=False)
    semester_target: Mapped[str] = mapped_column(String(32), nullable=False)
    semester_target_key: Mapped[int] = mapped_column(nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="OPEN")
    catatan_peningkatan: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        CheckConstraint("status IN ('OPEN', 'SELESAI', 'DIBATALKAN')", name="ck_followups_status"),
        Index("ix_followups_cpl_target", "cpl_id", "semester_target_key"),
        Index("ix_followups_status", "status"),
    )
