"""per-import component weights and angkatan

Revision ID: 009_import_weights_angkatan
Revises: 008_drop_import_source
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "009_import_weights_angkatan"
down_revision: Union[str, None] = "008_drop_import_source"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("import_batches", sa.Column("component_weights", sa.JSON(), nullable=True))
    op.add_column("import_batches", sa.Column("angkatan", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("import_batches", "angkatan")
    op.drop_column("import_batches", "component_weights")
