"""import domain tables (sim kur excel import)

Revision ID: 002_import_domain
Revises: 001_users
Create Date: 2026-09-22
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "002_import_domain"
down_revision: Union[str, None] = "001_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index(op.f("ix_courses_code"), "courses", ["code"], unique=True)

    op.create_table(
        "students",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("nim", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("nim"),
    )
    op.create_index(op.f("ix_students_nim"), "students", ["nim"], unique=True)

    op.create_table(
        "assessment_components",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("simkur_code", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=255), nullable=True),
        sa.Column("weight", sa.Numeric(5, 2), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("course_id", "simkur_code", name="uq_component_course_simkur"),
    )
    op.create_index(
        op.f("ix_assessment_components_course_id"), "assessment_components", ["course_id"]
    )

    op.create_table(
        "import_batches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=True),
        sa.Column("course_code", sa.String(length=64), nullable=False),
        sa.Column("semester", sa.String(length=32), nullable=False),
        sa.Column("class_section", sa.String(length=16), nullable=True),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="success"),
        sa.Column("student_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("component_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("errors_json", sa.JSON(), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_import_batches_course_code"), "import_batches", ["course_code"])
    op.create_index(op.f("ix_import_batches_semester"), "import_batches", ["semester"])

    op.create_table(
        "assessment_scores",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("component_id", sa.Uuid(), nullable=False),
        sa.Column("import_batch_id", sa.Uuid(), nullable=False),
        sa.Column("score", sa.Numeric(5, 2), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["component_id"], ["assessment_components.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["import_batch_id"], ["import_batches.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_assessment_scores_student_id"), "assessment_scores", ["student_id"])
    op.create_index(
        op.f("ix_assessment_scores_component_id"), "assessment_scores", ["component_id"]
    )
    op.create_index(
        op.f("ix_assessment_scores_import_batch_id"), "assessment_scores", ["import_batch_id"]
    )


def downgrade() -> None:
    op.drop_table("assessment_scores")
    op.drop_index(op.f("ix_import_batches_semester"), table_name="import_batches")
    op.drop_index(op.f("ix_import_batches_course_code"), table_name="import_batches")
    op.drop_table("import_batches")
    op.drop_index(
        op.f("ix_assessment_components_course_id"), table_name="assessment_components"
    )
    op.drop_table("assessment_components")
    op.drop_index(op.f("ix_students_nim"), table_name="students")
    op.drop_table("students")
    op.drop_index(op.f("ix_courses_code"), table_name="courses")
    op.drop_table("courses")
