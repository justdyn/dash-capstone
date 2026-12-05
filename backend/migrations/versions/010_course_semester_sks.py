"""courses.semester_ke and courses.sks for LKPS 2.0 Tabel 2.B.3 and program rollup weights

Revision ID: 010_course_semester_sks
Revises: 009_import_weights_angkatan
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "010_course_semester_sks"
down_revision: Union[str, None] = "009_import_weights_angkatan"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # batch mode: SQLite (test_provenance) cannot ALTER constraints in place.
    with op.batch_alter_table("courses") as batch:
        batch.add_column(sa.Column("semester_ke", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("sks", sa.Integer(), nullable=True))
        batch.create_check_constraint("ck_courses_semester_ke", "semester_ke BETWEEN 1 AND 8")
        batch.create_check_constraint("ck_courses_sks", "sks BETWEEN 1 AND 24")


def downgrade() -> None:
    with op.batch_alter_table("courses") as batch:
        batch.drop_constraint("ck_courses_sks", type_="check")
        batch.drop_constraint("ck_courses_semester_ke", type_="check")
        batch.drop_column("sks")
        batch.drop_column("semester_ke")
