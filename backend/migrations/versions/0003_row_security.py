"""Turns on row-level security for every table, Alembic's own included."""

from backend.migrations.row_security import enable_row_security

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    enable_row_security("organizations", "contacts", "deals", "activities", "people", "alembic_version")
