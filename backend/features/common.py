"""Helpers shared by the features: turning rows into JSON-ready dicts, and applying updates."""

from datetime import date, datetime
from typing import Any

from sqlalchemy import RowMapping

from backend.core.clock import iso_utc
from backend.core.errors import Invalid
from backend.domain.people import display_name


def row_dict(row: RowMapping | None) -> dict[str, Any]:
    if row is None:
        return {}
    out: dict[str, Any] = {}
    for key, value in row.items():
        if isinstance(value, datetime):
            out[key] = iso_utc(value)
        elif isinstance(value, date):
            out[key] = value.isoformat()
        else:
            out[key] = value
    for author in ("created_by", "updated_by"):
        email = out.pop(f"{author}_email", None)
        if author in out:
            out[author] = display_name(email) if email else None
    return out


def require_not_null(data: dict[str, Any], *fields: str) -> None:
    for field in fields:
        if field in data and data[field] is None:
            label = field.replace("_id", "").replace("_", " ").capitalize()
            raise Invalid(f"{label} is required.", field=field)
