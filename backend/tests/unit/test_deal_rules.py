from datetime import date

from hypothesis import given
from hypothesis import strategies as st

from backend.domain.deals import (
    apply_stage_change,
    default_probability,
    expected_revenue,
    is_late,
    stage_change_text,
)
from backend.domain.stages import STAGES

TODAY = date(2026, 12, 21)


def test_new_deal_takes_its_stages_probability() -> None:
    assert default_probability("new") == 10
    assert default_probability("negotiation") == 70


def test_stage_change_resets_probability_even_if_set_by_hand() -> None:
    change = apply_stage_change("proposal", date(2027, 1, 5), TODAY)
    assert change.probability == 40
    assert change.probability_manual is False


def test_won_or_lost_sets_close_date_to_today() -> None:
    assert apply_stage_change("won", date(2027, 3, 1), TODAY).close_date == TODAY
    assert apply_stage_change("lost", None, TODAY).close_date == TODAY


def test_leaving_won_keeps_the_close_date() -> None:
    assert apply_stage_change("negotiation", date(2026, 12, 1), TODAY).close_date == date(2026, 12, 1)


def test_expected_revenue() -> None:
    assert expected_revenue(120_000, 40) == 48_000
    assert expected_revenue(33_333, 70) == 23_333.1
    assert expected_revenue(10_000, 0) == 0


def test_late_at_the_edge_of_today() -> None:
    assert is_late("proposal", date(2026, 12, 20), TODAY)
    assert not is_late("proposal", TODAY, TODAY)
    assert not is_late("proposal", None, TODAY)
    assert not is_late("won", date(2026, 1, 1), TODAY)
    assert not is_late("lost", date(2026, 1, 1), TODAY)


def test_stage_change_wording() -> None:
    assert stage_change_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"
    assert stage_change_text("negotiation", "won") == "Moved from Negotiation to Won"


@given(st.integers(min_value=0, max_value=1_000_000_000), st.integers(min_value=0, max_value=100))
def test_expected_revenue_is_never_more_than_the_value(value: int, probability: int) -> None:
    assert 0 <= expected_revenue(value, probability) <= value


@given(st.sampled_from(STAGES), st.dates())
def test_stage_change_always_uses_the_usual_probability(stage: str, close: date) -> None:
    change = apply_stage_change(stage, close, TODAY)  # type: ignore[arg-type]
    assert change.probability == default_probability(stage)  # type: ignore[arg-type]
