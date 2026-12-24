"""The database engine: Postgres for the app, SQLite for the tests and for working offline."""

from collections.abc import Generator, Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import URL, Connection, Engine, NullPool, create_engine, event, func, make_url, select
from sqlalchemy.exc import ArgumentError
from sqlalchemy.schema import CreateSchema

from backend.core.config import SettingsError

# Supabase's Data API doesn't expose this schema, so the publishable key can't reach the tables (X12).
POSTGRES_SCHEMA = "accountable"
ENCRYPTED_MODES = ("require", "verify-ca", "verify-full")
# Any fixed number: whoever holds it is the one changing the tables.
MIGRATION_LOCK = 20261223


def is_postgres(bind: Engine | Connection) -> bool:
    return bind.dialect.name == "postgresql"


def make_engine(database_url: str) -> Engine:
    try:
        url = make_url(database_url)
    except (ArgumentError, ValueError):
        # `from None`, because the original error can quote the address and its password.
        raise SettingsError("DATABASE_URL isn't a database address the app can read.") from None
    if "@" in (url.host or ""):
        # The password was cut at its own @, so the host now holds the rest and errors would print it.
        raise SettingsError(
            "The password in DATABASE_URL has an @ in it. Write it as %40, "
            "or change the password to one with only letters and numbers."
        )
    if url.drivername == "sqlite":
        return _sqlite_engine(url)
    if url.drivername in ("postgres", "postgresql"):
        return _postgres_engine(url)
    raise SettingsError("DATABASE_URL must start with postgresql://.")


def _postgres_engine(url: URL) -> Engine:
    asked_for = url.query.get("sslmode")
    return create_engine(
        url.set(drivername="postgresql+psycopg"),
        connect_args={
            "sslmode": asked_for if asked_for in ENCRYPTED_MODES else "require",  # X16
            "connect_timeout": 10,
            "prepare_threshold": None,  # Supabase's poolers may not keep prepared statements
        },
        # Supabase's pooler allows few connections, and drops them while the app sleeps.
        pool_size=5,
        max_overflow=2,
        pool_pre_ping=True,
        execution_options={"schema_translate_map": {None: POSTGRES_SCHEMA}},
    )


def _sqlite_engine(url: URL) -> Engine:
    if url.database:
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection: Any, _record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.close()

    return engine


@contextmanager
def migration_conn(engine: Engine) -> Generator[Connection]:
    """One transaction for changing the tables, undone as a whole if anything fails."""
    if is_postgres(engine):
        with engine.begin() as conn:
            # Two copies of the app can start at once, during a deploy for example.
            conn.execute(select(func.pg_advisory_xact_lock(MIGRATION_LOCK)))
            conn.execute(CreateSchema(POSTGRES_SCHEMA, if_not_exists=True))
            # Alembic's ALTER statements don't follow the engine's schema, so set it for this transaction.
            conn.execute(select(func.set_config("search_path", POSTGRES_SCHEMA, True)))
            yield conn
        return
    # Python's SQLite driver can only undo table changes with `autocommit` off. Foreign keys stay off
    # too, because rebuilding a table drops the old one, which would cascade to rows that point at it.
    migrator = create_engine(engine.url, connect_args={"autocommit": False}, poolclass=NullPool)
    with migrator.begin() as conn:
        yield conn


@contextmanager
def read_only_conn(engine: Engine) -> Generator[Connection]:
    """A connection the database itself stops from writing (X18)."""
    if is_postgres(engine):
        with engine.connect().execution_options(postgresql_readonly=True) as conn:
            yield conn
        return
    with engine.connect() as conn:
        _set_query_only(conn, True)
        try:
            yield conn
        finally:
            _set_query_only(conn, False)  # the connection goes back to the pool


def _set_query_only(conn: Connection, on: bool) -> None:
    cursor = conn.connection.cursor()
    cursor.execute(f"PRAGMA query_only = {'ON' if on else 'OFF'}")
    cursor.close()


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request: committed if the request succeeds, rolled back if not."""
    engine: Engine = request.app.state.engine
    with engine.begin() as conn:
        yield conn


# "function" scope ends the transaction before the reply is sent. FastAPI's default ends it
# afterwards, so the browser's next read could arrive before the commit and miss the change (G2).
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
