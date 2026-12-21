"""Deal rules that don't need the database (R1–R5)."""

from dataclasses import dataclass
from datetime import date

from backend.domain.stages import LABELS, PROBABILITY, Stage, is_closed, is_open


def default_probability(stage: Stage) -> int:
    return PROBABILITY[stage]


def expected_revenue(value: int, probability: int) -> float:
    """R3: value × probability of close."""
    return value * probability / 100


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """R2: an open deal whose close date is before today."""
    return is_open(stage) and close_date is not None and close_date < today


def stage_change_text(from_stage: Stage, to_stage: Stage) -> str:
    """R5: the wording of a stage-change entry."""
    return f"Moved from {LABELS[from_stage]} to {LABELS[to_stage]}"


@dataclass(frozen=True)
class StageChange:
    probability: int
    probability_manual: bool
    close_date: date | None


def apply_stage_change(new_stage: Stage, close_date: date | None, today: date) -> StageChange:
    """R1 and R4: a stage change sets the stage's probability, and Won or Lost set the close
    date to today. Leaving Won or Lost keeps the close date."""
    return StageChange(
        probability=default_probability(new_stage),
        probability_manual=False,
        close_date=today if is_closed(new_stage) else close_date,
    )
