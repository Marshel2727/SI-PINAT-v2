from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.cli.seed import seed_admin, seed_courses
from app.core.config import get_settings
from app.core.security import (
    admin_rate_limiter,
    hash_password,
    login_rate_limiter,
    register_rate_limiter,
)
from app.db.models import Base, Student
from app.db.session import get_db
from app.main import create_app
from app.services.course_service import invalidate_course_cache
from app.services.question_service import seed_questions


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )

    session = TestingSessionLocal()
    try:
        session.add_all(
            [
                Student(
                    nim="250210500014",
                    full_name="Asyifa Nur Cahya Kamila",
                    prodi="Teknik Komputer",
                    class_name="TEKOM A",
                    angkatan=2025,
                    semester=4,
                    password_hash=hash_password("tekom2026"),
                ),
                Student(
                    nim="250209500001",
                    full_name="Mahasiswa PTIK Uji",
                    prodi="Pendidikan Teknik Informatika & Komputer",
                    class_name="PTIK A",
                    angkatan=2025,
                    semester=4,
                    password_hash=hash_password("ptik2026"),
                ),
            ]
        )
        session.commit()
        seed_admin(session)
        seed_courses(session)
        seed_questions(session)
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    get_settings.cache_clear()
    invalidate_course_cache()
    login_rate_limiter.clear()
    register_rate_limiter.clear()
    admin_rate_limiter.clear()
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    login_rate_limiter.clear()
    register_rate_limiter.clear()
    admin_rate_limiter.clear()
    invalidate_course_cache()
    get_settings.cache_clear()
