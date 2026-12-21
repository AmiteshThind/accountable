from datetime import date, timedelta

from backend.domain.followups import follow_up_state, upcoming_until

TODAY = date(2026, 12, 21)


def test_overdue_is_before_today() -> None:
    assert follow_up_state(TODAY - timedelta(days=1), False, TODAY) == "overdue"


def test_today_is_upcoming() -> None:
    assert follow_up_state(TODAY, False, TODAY) == "upcoming"


def test_upcoming_edge_at_14_days() -> None:
    assert follow_up_state(TODAY + timedelta(days=14), False, TODAY) == "upcoming"
    assert follow_up_state(TODAY + timedelta(days=15), False, TODAY) is None
    assert upcoming_until(TODAY) == date(2027, 1, 4)


def test_done_and_missing_are_left_out() -> None:
    assert follow_up_state(TODAY - timedelta(days=3), True, TODAY) is None
    assert follow_up_state(TODAY, True, TODAY) is None
    assert follow_up_state(None, False, TODAY) is None
