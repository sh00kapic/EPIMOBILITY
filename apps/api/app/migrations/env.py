"""Alembic environment. The target schema is `app.db.Base.metadata`.

Run by the API at startup (`app.main.migrate`, on its own connection) and by the `alembic` command (on `DATABASE_URL`,
like the API): see CONTRIBUTING.md, "Changing the data model".
"""

from alembic import context

from app import db


def run(connection):
    # render_as_batch: SQLite cannot alter a column in place, Alembic then rebuilds the table
    context.configure(connection=connection, target_metadata=db.Base.metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if (connection := context.config.attributes.get("connection")) is not None:
    run(connection)
else:
    with db.engine.begin() as connection:
        run(connection)
