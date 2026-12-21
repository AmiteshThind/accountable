"""What "today" is, and timestamps in UTC.

The browser sends its local date as `?today=YYYY-MM-DD`, so the browser and the server agree on
what today is. Without it, the computer's local date is used. Timestamps are stored in UTC.
"""

from datetime import UTC, date, datetime

from fastapi import Query


def get_today(today: date | None = Query(default=None)) -> date:
    return today or date.today()


def utc_now() -> datetime:
    """Now, in UTC, without a time zone attached (that's how it's stored)."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def to_utc_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value.replace(microsecond=0)


def iso_utc(value: datetime | None) -> str | None:
    """A stored UTC timestamp as ISO 8601 with a `Z`, so browsers read it as UTC."""
    if value is None:
        return None
    return value.replace(tzinfo=None, microsecond=0).isoformat() + "Z"
