"""Brings the database's tables up to date when the app starts."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, inspect

from backend.core.db import POSTGRES_SCHEMA, is_postgres


def migrate(conn: Connection, revision: str = "head") -> bool:
    """Runs the migrations missing up to `revision`, in the connection's transaction.

    True if the database was empty.
    """
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent))
    config.attributes["connection"] = conn
    is_new = not inspect(conn).get_table_names(schema=POSTGRES_SCHEMA if is_postgres(conn) else None)
    command.upgrade(config, revision)
    return is_new
