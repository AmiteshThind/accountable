"""The tables, in SQLAlchemy Core. A change here needs a migration in `backend/migrations`."""

from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

metadata = MetaData()

STATUSES = ("lead", "qualified", "customer")
STAGE_VALUES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")


def _in(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _authorship() -> tuple[Column[Any], ...]:
    """Who added a record and who last changed it. No author means sample data (Decision 20)."""
    return (
        Column("created_at", DateTime, nullable=False),
        Column("created_by", String(36), ForeignKey("people.id")),
        Column("updated_at", DateTime, nullable=False),
        Column("updated_by", String(36), ForeignKey("people.id")),
    )


people = Table(
    "people",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("email", String(254), nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(2048)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_authorship(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(254)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE"), index=True),
    Column("status", String(20), nullable=False, server_default="lead"),
    *_authorship(),
    CheckConstraint(_in("status", STATUSES), name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False),
    Column("probability_manual", Boolean, nullable=False, server_default="0"),
    Column("close_date", Date),
    Column("position", Float, nullable=False, server_default="0"),
    *_authorship(),
    CheckConstraint(_in("stage", STAGE_VALUES), name="deal_stage"),
    CheckConstraint("value >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    *_authorship(),
    CheckConstraint(_in("type", ACTIVITY_TYPES), name="activity_type"),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)",
        name="activity_one_record",
    ),
    Index("ix_activities_follow_up", "follow_up_date", "done"),
)
