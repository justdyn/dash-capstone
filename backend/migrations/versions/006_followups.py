"""follow-up log

Revision ID: 006_followups
Revises: 005_thresholds
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "006_followups"
down_revision: Union[str, None] = "005_thresholds"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "followups",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("cpl_id", sa.Uuid(), nullable=False),
        sa.Column("course_code", sa.String(length=32), nullable=False),
        sa.Column("sub_cpmk_code", sa.String(length=64), nullable=True),
        sa.Column("semester", sa.String(length=32), nullable=False),
        sa.Column("tindakan", sa.Text(), nullable=False),
        sa.Column("pic", sa.Text(), nullable=False),
        sa.Column("semester_target", sa.String(length=32), nullable=False),
        sa.Column("semester_target_key", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="OPEN"),
        sa.Column("catatan_peningkatan", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "status IN ('OPEN', 'SELESAI', 'DIBATALKAN')", name="ck_followups_status"
        ),
        sa.ForeignKeyConstraint(["cpl_id"], ["cpls.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_followups_cpl_target", "followups", ["cpl_id", "semester_target_key"])
    op.create_index("ix_followups_status", "followups", ["status"])


def downgrade() -> None:
    op.drop_index("ix_followups_status", table_name="followups")
    op.drop_index("ix_followups_cpl_target", table_name="followups")
    op.drop_table("followups")
