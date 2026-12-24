from datetime import date, datetime, timedelta

import pytest

from backend.features.assistant.lookups import clock


@pytest.mark.parametrize(
    ("local", "hours"),
    [("2026-12-21T05:01", -5), ("2026-12-21T15:29", 5.5), ("2026-12-21T10:00", 0)],
)
def test_the_offset_comes_from_the_browsers_clock(local: str, hours: float) -> None:
    at = clock(date(2026, 12, 21), datetime.fromisoformat(local), datetime(2026, 12, 21, 10, 0))
    assert at.offset == timedelta(hours=hours)
