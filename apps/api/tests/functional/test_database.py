"""Database connection: the API keeps answering when the database closes its connections."""

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from app import db
from app.main import app


def test_api_answers_after_the_database_closed_its_connections(tmp_path):
    """Neon suspends an idle database and closes every connection. The next request used to answer 500."""
    engine = db.make_engine(f"sqlite:///{tmp_path / 'api.db'}")  # the factory used in production
    opened = []
    event.listen(engine, "connect", lambda connection, _record: opened.append(connection))
    sessions = sessionmaker(engine)

    def override():
        with sessions() as s:
            yield s

    app.dependency_overrides[db.get_db] = override
    try:
        client = TestClient(app, raise_server_exceptions=False)
        assert client.get("/api/health").status_code == 200
        for connection in opened:  # what the database server does when it suspends
            connection.close()
        assert client.get("/api/health").status_code == 200
    finally:
        app.dependency_overrides.clear()
