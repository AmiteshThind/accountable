"""Contact and deal timelines, newest first (P2, P4, Decision 5)."""

from typing import Any

from sqlalchemy import Connection, or_, select

from backend.core.schema import activities, deals
from backend.features.activities.service import activity_rows


def contact_timeline(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    """Activities on the contact, plus those on deals where they're the main contact now."""
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return activity_rows(
        conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
    )


def deal_timeline(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    return activity_rows(conn, activities.c.deal_id == deal_id)
