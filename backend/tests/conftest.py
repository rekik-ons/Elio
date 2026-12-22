import os

# Posé avant tout import de l'application : les variables d'environnement priment sur un éventuel backend/.env
os.environ["AI_PROVIDER"] = "mock"
os.environ["AI_API_KEY"] = ""
os.environ["AI_MODEL"] = ""
os.environ["SECRET_KEY"] = "test-secret-key-test-secret-key-0123456789"
os.environ["QUOTA_FREE_DAILY_MESSAGES"] = "50"
os.environ["QUOTA_FREE_DAILY_TOKENS"] = "100000"
os.environ["AI_PRICE_IN_PER_MTOK"] = ""
os.environ["AI_PRICE_OUT_PER_MTOK"] = ""

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base
from app import models  # noqa: F401


@pytest.fixture()
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, expire_on_commit=False)()
    yield session
    session.close()


@pytest.fixture()
def client(db):
    from fastapi.testclient import TestClient

    from app import emailer
    from app.db import get_db
    from app.main import app

    app.dependency_overrides[get_db] = lambda: db
    emailer.outbox.clear()
    yield TestClient(app)
    app.dependency_overrides.clear()
