"""one success batch per course, semester, and class

Revision ID: 007_import_batch_unique
Revises: 006_followups
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "007_import_batch_unique"
down_revision: Union[str, None] = "006_followups"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    dupes = conn.execute(
        sa.text(
            """
            SELECT course_code, semester, COALESCE(class_section, '')
            FROM import_batches
            WHERE status = 'success'
            GROUP BY course_code, semester, COALESCE(class_section, '')
            HAVING COUNT(*) > 1
            """
        )
    ).fetchall()
    if dupes:
        listed = "; ".join(f"{code} {semester} {section}".strip() for code, semester, section in dupes)
        raise RuntimeError(f"duplicate success batches: {listed}")
    op.execute(
        sa.text(
            """
            CREATE UNIQUE INDEX uq_import_batches_success_scope
            ON import_batches (course_code, semester, COALESCE(class_section, ''))
            WHERE status = 'success'
            """
        )
    )
    globals_ = conn.execute(sa.text("SELECT COUNT(*) FROM thresholds WHERE scope = 'global'")).scalar()
    if globals_ and int(globals_) > 1:
        raise RuntimeError(f"duplicate global thresholds: {globals_}")
    op.execute(
        sa.text(
            """
            CREATE UNIQUE INDEX uq_thresholds_global
            ON thresholds (scope)
            WHERE scope = 'global'
            """
        )
    )


def downgrade() -> None:
    op.drop_index("uq_thresholds_global", table_name="thresholds")
    op.drop_index("uq_import_batches_success_scope", table_name="import_batches")
