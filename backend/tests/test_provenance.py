"""Provenance columns, semester key, and migration/metadata drift."""

import pathlib
import uuid

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine

from app.core.database import Base
from app.models import curriculum, simkur, user  # noqa: F401
from app.models.simkur import ImportBatch
from app.services.semester_key import angkatan_if_valid, semester_key


def test_import_batch_has_no_source_column():
    assert "source" not in ImportBatch.__table__.columns


def test_semester_key_and_angkatan_bounds():
    assert semester_key("Ganjil 2023/2024") == 20231
    assert semester_key("Genap 2023/2024") == 20232
    assert semester_key("2024/2025-1") == 0
    assert semester_key(None) == 0
    assert angkatan_if_valid("10241001") == 2024
    assert angkatan_if_valid("99000001") is None
    assert angkatan_if_valid("1024100") is None


def test_migrated_schema_matches_metadata(tmp_path):
    db_path = tmp_path / "drift.db"
    cfg = Config(str(pathlib.Path(__file__).resolve().parents[1] / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_path}")
    command.upgrade(cfg, "head")
    reflected = sa.inspect(create_engine(f"sqlite:///{db_path}"))
    names = set(reflected.get_table_names())
    for table_name, table in Base.metadata.tables.items():
        assert table_name in names
        columns = {col["name"] for col in reflected.get_columns(table_name)}
        assert columns == {col.name for col in table.columns}


def test_duplicate_success_batches_abort_unique_index(tmp_path):
    db_path = tmp_path / "dup.db"
    cfg = Config(str(pathlib.Path(__file__).resolve().parents[1] / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_path}")
    command.upgrade(cfg, "006_followups")
    engine = create_engine(f"sqlite:///{db_path}")
    with engine.begin() as conn:
        for _ in range(2):
            conn.execute(
                sa.text(
                    """
                    INSERT INTO import_batches (
                        id, course_code, semester, class_section, filename, status,
                        student_count, component_count, source, semester_key, created_at
                    ) VALUES (
                        :id, 'SI2514024', '2024/2025-1', 'A', 'a.xlsx', 'success',
                        0, 0, 'REAL', 0, '2024-01-01 00:00:00'
                    )
                    """
                ),
                {"id": str(uuid.uuid4())},
            )
    with pytest.raises(RuntimeError, match="duplicate success batches: SI2514024 2024/2025-1 A"):
        command.upgrade(cfg, "head")


def test_null_class_and_global_threshold_stay_unique(tmp_path):
    db_path = tmp_path / "uniq.db"
    url = f"sqlite:///{db_path}"
    cfg = Config(str(pathlib.Path(__file__).resolve().parents[1] / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", url)
    command.upgrade(cfg, "head")
    engine = create_engine(url)
    insert = sa.text(
        """
        INSERT INTO import_batches (
            id, course_code, semester, class_section, filename, status,
            student_count, component_count, semester_key, created_at
        ) VALUES (
            :id, 'SI2514024', '2024/2025-1', NULL, 'a.xlsx', 'success',
            0, 0, 0, '2024-01-01 00:00:00'
        )
        """
    )
    with engine.begin() as conn:
        conn.execute(insert, {"id": str(uuid.uuid4())})
    with pytest.raises(sa.exc.IntegrityError):
        with engine.begin() as conn:
            conn.execute(insert, {"id": str(uuid.uuid4())})
    with pytest.raises(sa.exc.IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                sa.text(
                    """
                    INSERT INTO thresholds (id, scope, skor_min, proporsi_min, is_official)
                    VALUES (:id, 'global', 66, 0.75, 0)
                    """
                ),
                {"id": str(uuid.uuid4())},
            )
