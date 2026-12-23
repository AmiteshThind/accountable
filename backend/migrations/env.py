"""Alembic runs this for every command. The caller owns the connection and its transaction."""

from alembic import context

from backend.core.db import POSTGRES_SCHEMA, is_postgres
from backend.core.schema import metadata

conn = context.config.attributes["connection"]
context.configure(
    connection=conn,
    target_metadata=metadata,
    version_table_schema=POSTGRES_SCHEMA if is_postgres(conn) else None,
    # Alembic assumes SQLite can't undo a table change. It can, on the connection `migrate` is given.
    transactional_ddl=True,
)
with context.begin_transaction():
    context.run_migrations()
