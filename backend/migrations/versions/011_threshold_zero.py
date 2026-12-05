"""Allow 0 percent as a threshold.

Revision ID: 011_threshold_zero
Revises: 010_course_semester_sks
"""

import sqlalchemy as sa
from alembic import op

revision = "011_threshold_zero"
down_revision = "010_course_semester_sks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("thresholds") as batch:
        batch.drop_constraint("ck_thresholds_proporsi", type_="check")
        batch.create_check_constraint("ck_thresholds_proporsi", "proporsi_min >= 0 AND proporsi_min <= 1")


def downgrade() -> None:
    if op.get_bind().execute(sa.text("SELECT 1 FROM thresholds WHERE proporsi_min = 0 LIMIT 1")).scalar():
        raise RuntimeError("Ubah ambang proporsi 0% sebelum menurunkan skema.")
    with op.batch_alter_table("thresholds") as batch:
        batch.drop_constraint("ck_thresholds_proporsi", type_="check")
        batch.create_check_constraint("ck_thresholds_proporsi", "proporsi_min > 0 AND proporsi_min <= 1")
