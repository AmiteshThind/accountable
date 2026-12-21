"""Overdue and upcoming follow-ups (Decision 7)."""

from datetime import date, timedelta
from typing import Literal

UPCOMING_DAYS = 14

FollowUpState = Literal["overdue", "upcoming"]


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> FollowUpState | None:
    """Overdue: not done and due before today. Upcoming: not done and due today or in the next
    14 days. Anything else isn't shown on the dashboard."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return None


def upcoming_until(today: date) -> date:
    return today + timedelta(days=UPCOMING_DAYS)
