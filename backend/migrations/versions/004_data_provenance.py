"""data provenance: source, semester_key, angkatan, mapping_status

Revision ID: 004_data_provenance
Revises: 003_curriculum_mapping
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from app.services.semester_key import angkatan_if_valid, semester_key

revision: str = "004_data_provenance"
down_revision: Union[str, None] = "003_curriculum_mapping"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "import_batches",
        sa.Column("source", sa.String(length=8), nullable=False, server_default="REAL"),
    )
    op.add_column(
        "import_batches",
        sa.Column("semester_key", sa.Integer(), nullable=False, server_default="0"),
    )
    # ponytail: SQLite ALTER cannot add CHECK. Postgres still gets it. create_all tests use the model constraint.
    if op.get_bind().dialect.name != "sqlite":
        op.create_check_constraint(
            "ck_import_batches_source", "import_batches", "source IN ('REAL', 'DUMMY')"
        )
    op.create_index(
        "ix_import_batches_course_semester_key",
        "import_batches",
        ["course_code", "semester_key"],
    )
    op.add_column("students", sa.Column("angkatan", sa.Integer(), nullable=True))
    op.add_column(
        "courses",
        sa.Column("mapping_status", sa.String(length=16), nullable=False, server_default="ESTIMASI"),
    )
    if op.get_bind().dialect.name != "sqlite":
        op.create_check_constraint(
            "ck_courses_mapping_status", "courses", "mapping_status IN ('ESTIMASI', 'RESMI')"
        )

    bind = op.get_bind()
    for row in bind.execute(sa.text("SELECT id, semester FROM import_batches")).fetchall():
        key = semester_key(row.semester)
        if key == 0:
            print(f"unparsable semester label: {row.semester}")
        bind.execute(
            sa.text("UPDATE import_batches SET semester_key = :key WHERE id = :id"),
            {"key": key, "id": row.id},
        )
    for row in bind.execute(sa.text("SELECT id, nim FROM students")).fetchall():
        year = angkatan_if_valid(row.nim)
        if year is None:
            continue
        bind.execute(
            sa.text("UPDATE students SET angkatan = :year WHERE id = :id"),
            {"year": year, "id": row.id},
        )


def downgrade() -> None:
    if op.get_bind().dialect.name != "sqlite":
        op.drop_constraint("ck_courses_mapping_status", "courses", type_="check")
    op.drop_column("courses", "mapping_status")
    op.drop_column("students", "angkatan")
    op.drop_index("ix_import_batches_course_semester_key", table_name="import_batches")
    if op.get_bind().dialect.name != "sqlite":
        op.drop_constraint("ck_import_batches_source", "import_batches", type_="check")
    op.drop_column("import_batches", "semester_key")
    op.drop_column("import_batches", "source")
