"""Migrations: the schema a deployed database gets is the schema of the models, and it evolves without a reset."""

from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from app import db
from app.main import migrate


def _engine(tmp_path, name="api.db"):
    return create_engine(f"sqlite:///{tmp_path / name}")


def _checks(engine) -> dict:
    found = inspect(engine)
    tables = set(found.get_table_names()) - {"alembic_version"}
    return {t: sorted(c["sqltext"] for c in found.get_check_constraints(t)) for t in tables}


def test_migrations_build_the_schema_of_the_models(tmp_path):
    """A model changed without a migration fails here: deployed databases would never get the change."""
    engine = _engine(tmp_path)
    migrate(engine)
    migrate(engine)  # every startup runs it: the second time changes nothing
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), db.Base.metadata) == []


def test_migrations_keep_the_rules_the_database_enforces(tmp_path):
    """The comparison above ignores CHECK constraints, and autogenerate drops those declared on a column
    (`capacity >= 0`, the list of roles): compare them with what the models create."""
    models, migrated = _engine(tmp_path, "models.db"), _engine(tmp_path)
    db.Base.metadata.create_all(models)
    migrate(migrated)
    assert _checks(migrated) == _checks(models)


def test_a_database_created_before_migrations_is_adopted(tmp_path):
    """Local databases created by `create_all` (before migrations) start as they are, without losing their data."""
    engine = _engine(tmp_path)
    db.Base.metadata.create_all(engine)
    migrate(engine)
    with engine.connect() as connection:
        assert MigrationContext.configure(connection).get_current_revision() is not None
