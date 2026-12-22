"""Migrations: the schema a deployed database gets is the schema of the models, and it evolves without a reset."""

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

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
    """Local databases created by `create_all` before migrations existed have the 0001 schema and no version table.
    They start as they are, keep their data, and get the later migrations."""
    engine = _engine(tmp_path)
    config = Config()
    config.set_main_option("script_location", "app:migrations")
    with engine.begin() as connection:  # such a database: the 0001 schema, without the version table
        config.attributes["connection"] = connection
        command.upgrade(config, "0001")
        connection.execute(text("DROP TABLE alembic_version"))
        connection.execute(text("INSERT INTO rule_configs VALUES ('kept', 'kept', '{}', '2026-12-01 00:00:00')"))
    migrate(engine)
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), db.Base.metadata) == []
        assert connection.execute(text("SELECT name FROM rule_configs")).scalar() == "kept"
