import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models import curriculum, simkur, user  # noqa: F401
from app.services import curriculum_seed
from tests.fixture_paths import CI_FIXTURES

SQLALCHEMY_DATABASE_URL = "sqlite://"


@pytest.fixture(autouse=True)
def _synthetic_samples(monkeypatch):
    # .docs/ is gitignored, so CI seeds from the tracked synthetic copies.
    monkeypatch.setattr(curriculum_seed, "SAMPLES", CI_FIXTURES)


@pytest.fixture()
def db_session():
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
