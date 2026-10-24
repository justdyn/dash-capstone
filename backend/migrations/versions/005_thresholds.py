"""thresholds table and the unvalidated global row

Revision ID: 005_thresholds
Revises: 004_data_provenance
"""

import uuid
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "005_thresholds"
down_revision: Union[str, None] = "004_data_provenance"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "thresholds",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("scope", sa.String(length=16), nullable=False),
        sa.Column("cpl_id", sa.Uuid(), nullable=True),
        sa.Column("skor_min", sa.Numeric(5, 2), nullable=False),
        sa.Column("proporsi_min", sa.Numeric(4, 3), nullable=False),
        sa.Column("is_official", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("updated_by", sa.Uuid(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("scope IN ('global', 'cpl')", name="ck_thresholds_scope"),
        sa.CheckConstraint("skor_min >= 0 AND skor_min <= 100", name="ck_thresholds_skor"),
        sa.CheckConstraint("proporsi_min > 0 AND proporsi_min <= 1", name="ck_thresholds_proporsi"),
        sa.ForeignKeyConstraint(["cpl_id"], ["cpls.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["updated_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("scope", "cpl_id", name="uq_thresholds_scope_cpl"),
    )
    op.bulk_insert(
        sa.table(
            "thresholds",
            sa.column("id", sa.Uuid()),
            sa.column("scope", sa.String()),
            sa.column("cpl_id", sa.Uuid()),
            sa.column("skor_min", sa.Numeric()),
            sa.column("proporsi_min", sa.Numeric()),
            sa.column("is_official", sa.Boolean()),
        ),
        [
            {
                "id": uuid.uuid4(),
                "scope": "global",
                "cpl_id": None,
                "skor_min": 66,
                "proporsi_min": 0.75,
                "is_official": False,
            }
        ],
    )


def downgrade() -> None:
    op.drop_table("thresholds")
