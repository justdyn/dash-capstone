"""Normalize course, curriculum and student keys to named unique constraints."""

import sqlalchemy as sa
from alembic import op

revision = "012_unique_codes"
down_revision = "011_threshold_zero"
branch_labels = None
depends_on = None

KEYS = (("courses", "code"), ("cpls", "code"), ("cpmks", "code"), ("students", "nim"))
LEGACY_NAMING = {"uq": "%(table_name)s_%(column_0_name)s_key"}


def upgrade() -> None:
    bind = op.get_bind()
    for table, column in KEYS:
        field = sa.column(column)
        duplicates = bind.execute(
            sa.select(field)
            .select_from(sa.table(table, field))
            .where(field.is_not(None))
            .group_by(field)
            .having(sa.func.count() > 1)
            .order_by(field)
            .limit(10)
        ).scalars().all()
        if duplicates:
            raise RuntimeError(f"Cannot add UNIQUE({table}.{column}); duplicates: {duplicates!r}")

    inspector = sa.inspect(bind)
    for table, column in KEYS:
        legacy = f"{table}_{column}_key"
        constraint = f"uq_{table}_{column}"
        index = f"ix_{table}_{column}"
        existing = inspector.get_unique_constraints(table)
        if bind.dialect.name == "postgresql" and any(key["name"] == legacy for key in existing):
            # Rename the existing constraint and its backing index without rebuilding them.
            op.execute(sa.text(f"ALTER TABLE {table} RENAME CONSTRAINT {legacy} TO {constraint}"))
            op.execute(sa.text(f"DROP INDEX IF EXISTS {index}"))
            continue
        with op.batch_alter_table(table, naming_convention=LEGACY_NAMING) as batch:
            if any(key["column_names"] == [column] for key in existing):
                batch.drop_constraint(legacy, type_="unique")
            batch.create_unique_constraint(constraint, [column])
            if any(item["name"] == index for item in inspector.get_indexes(table)):
                batch.drop_index(index)


def downgrade() -> None:
    for table, column in reversed(KEYS):
        legacy = f"{table}_{column}_key"
        constraint = f"uq_{table}_{column}"
        index = f"ix_{table}_{column}"
        if op.get_bind().dialect.name == "postgresql":
            op.execute(sa.text(f"ALTER TABLE {table} RENAME CONSTRAINT {constraint} TO {legacy}"))
            op.create_index(index, table, [column], unique=True)
        else:
            with op.batch_alter_table(table, table_args=(sa.UniqueConstraint(column),)) as batch:
                batch.drop_constraint(constraint, type_="unique")
                batch.create_index(index, [column], unique=True)
