"""curriculum mapping (CPL-CPMK-sub-CPMK)

Revision ID: 003_curriculum_mapping
Revises: 002_import_domain
Create Date: 2026-09-22
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "003_curriculum_mapping"
down_revision: Union[str, None] = "002_import_domain"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cpls",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index(op.f("ix_cpls_code"), "cpls", ["code"], unique=True)

    op.create_table(
        "cpmks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index(op.f("ix_cpmks_code"), "cpmks", ["code"], unique=True)

    op.create_table(
        "cpmk_cpl_links",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("cpmk_id", sa.Uuid(), nullable=False),
        sa.Column("cpl_id", sa.Uuid(), nullable=False),
        sa.Column("weight", sa.Numeric(5, 2), nullable=True),
        sa.ForeignKeyConstraint(["cpmk_id"], ["cpmks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["cpl_id"], ["cpls.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("cpmk_id", "cpl_id", name="uq_cpmk_cpl"),
    )
    op.create_index(op.f("ix_cpmk_cpl_links_cpmk_id"), "cpmk_cpl_links", ["cpmk_id"])
    op.create_index(op.f("ix_cpmk_cpl_links_cpl_id"), "cpmk_cpl_links", ["cpl_id"])

    op.create_table(
        "course_cpmk_links",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("cpmk_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["cpmk_id"], ["cpmks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("course_id", "cpmk_id", name="uq_course_cpmk"),
    )
    op.create_index(
        op.f("ix_course_cpmk_links_course_id"), "course_cpmk_links", ["course_id"]
    )
    op.create_index(op.f("ix_course_cpmk_links_cpmk_id"), "course_cpmk_links", ["cpmk_id"])

    op.create_table(
        "sub_cpmks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("cpmk_id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=False),
        sa.Column("simkur_code", sa.String(length=64), nullable=True),
        sa.ForeignKeyConstraint(["cpmk_id"], ["cpmks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("cpmk_id", "code", name="uq_sub_cpmk_cpmk_code"),
    )
    op.create_index(op.f("ix_sub_cpmks_cpmk_id"), "sub_cpmks", ["cpmk_id"])
    op.create_index(op.f("ix_sub_cpmks_simkur_code"), "sub_cpmks", ["simkur_code"])

    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("assessment_components") as batch:
            batch.add_column(sa.Column("sub_cpmk_id", sa.Uuid(), nullable=True))
            batch.create_foreign_key(
                "fk_assessment_components_sub_cpmk_id",
                "sub_cpmks",
                ["sub_cpmk_id"],
                ["id"],
                ondelete="SET NULL",
            )
            batch.create_index(op.f("ix_assessment_components_sub_cpmk_id"), ["sub_cpmk_id"])
    else:
        op.add_column("assessment_components", sa.Column("sub_cpmk_id", sa.Uuid(), nullable=True))
        op.create_foreign_key(
            "fk_assessment_components_sub_cpmk_id",
            "assessment_components",
            "sub_cpmks",
            ["sub_cpmk_id"],
            ["id"],
            ondelete="SET NULL",
        )
        op.create_index(
            op.f("ix_assessment_components_sub_cpmk_id"),
            "assessment_components",
            ["sub_cpmk_id"],
        )


def downgrade() -> None:
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("assessment_components") as batch:
            batch.drop_index(op.f("ix_assessment_components_sub_cpmk_id"))
            batch.drop_constraint("fk_assessment_components_sub_cpmk_id", type_="foreignkey")
            batch.drop_column("sub_cpmk_id")
    else:
        op.drop_index(op.f("ix_assessment_components_sub_cpmk_id"), "assessment_components")
        op.drop_constraint(
            "fk_assessment_components_sub_cpmk_id", "assessment_components", type_="foreignkey"
        )
        op.drop_column("assessment_components", "sub_cpmk_id")

    op.drop_index(op.f("ix_sub_cpmks_simkur_code"), "sub_cpmks")
    op.drop_index(op.f("ix_sub_cpmks_cpmk_id"), "sub_cpmks")
    op.drop_table("sub_cpmks")

    op.drop_index(op.f("ix_course_cpmk_links_cpmk_id"), "course_cpmk_links")
    op.drop_index(op.f("ix_course_cpmk_links_course_id"), "course_cpmk_links")
    op.drop_table("course_cpmk_links")

    op.drop_index(op.f("ix_cpmk_cpl_links_cpl_id"), "cpmk_cpl_links")
    op.drop_index(op.f("ix_cpmk_cpl_links_cpmk_id"), "cpmk_cpl_links")
    op.drop_table("cpmk_cpl_links")

    op.drop_index(op.f("ix_cpmks_code"), "cpmks")
    op.drop_table("cpmks")

    op.drop_index(op.f("ix_cpls_code"), "cpls")
    op.drop_table("cpls")
