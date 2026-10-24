"""drop import_batches.source

Revision ID: 008_drop_import_source
Revises: 007_import_batch_unique
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "008_drop_import_source"
down_revision: Union[str, None] = "007_import_batch_unique"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if op.get_bind().dialect.name != "sqlite":
        op.drop_constraint("ck_import_batches_source", "import_batches", type_="check")
    op.drop_column("import_batches", "source")


def downgrade() -> None:
    op.add_column(
        "import_batches",
        sa.Column("source", sa.String(length=8), nullable=False, server_default="REAL"),
    )
    if op.get_bind().dialect.name != "sqlite":
        op.create_check_constraint(
            "ck_import_batches_source", "import_batches", "source IN ('REAL', 'DUMMY')"
        )
