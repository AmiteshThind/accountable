"""The database engine, with foreign keys switched on for every connection (Decision 12)."""

from collections.abc import Iterator
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection: Any, _record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request: committed if the request succeeds, rolled back if not."""
    engine: Engine = request.app.state.engine
    with engine.begin() as conn:
        yield conn


# "function" scope ends the transaction before the reply is sent. FastAPI's default ends it
# afterwards, so the browser's next read could arrive before the commit and miss the change (G2).
Conn = Annotated[Connection, Depends(get_conn, scope="function")]
