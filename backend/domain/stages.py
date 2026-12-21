"""Deal stages: their order, usual probabilities, and which are open (R1, R2)."""

from typing import Literal, get_args

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: tuple[Stage, ...] = get_args(Stage)

LABELS: dict[Stage, str] = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

PROBABILITY: dict[Stage, int] = {
    "new": 10,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}

CLOSED_STAGES: tuple[Stage, ...] = ("won", "lost")
OPEN_STAGES: tuple[Stage, ...] = tuple(s for s in STAGES if s not in CLOSED_STAGES)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_closed(stage: str) -> bool:
    return stage in CLOSED_STAGES


def stage_list() -> list[dict[str, object]]:
    return [{"id": s, "label": LABELS[s], "probability": PROBABILITY[s], "open": is_open(s)} for s in STAGES]
