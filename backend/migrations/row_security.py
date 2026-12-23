"""Postgres's row-level security, a second lock on the tables behind X12.

With no policies, it shuts out every role but the tables' owner, which is who the app connects as. So
Supabase's public roles get nothing even if someone gives them access to the schema by mistake.
"""

from typing import Any

from alembic import op
from sqlalchemy import TableClause, table
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.schema import ExecutableDDLElement

from backend.core.db import POSTGRES_SCHEMA


class EnableRowSecurity(ExecutableDDLElement):
    """SQLAlchemy has no construct of its own for this."""

    def __init__(self, target: TableClause) -> None:
        self.protected = target


@compiles(EnableRowSecurity)
def _enable_row_security(element: EnableRowSecurity, compiler: Any, **_kw: Any) -> str:
    return f"ALTER TABLE {compiler.preparer.format_table(element.protected)} ENABLE ROW LEVEL SECURITY"


def enable_row_security(*names: str) -> None:
    """For use in a migration, on every table it adds. SQLite has no such thing."""
    if op.get_context().dialect.name == "postgresql":
        for name in names:
            op.execute(EnableRowSecurity(table(name, schema=POSTGRES_SCHEMA)))
