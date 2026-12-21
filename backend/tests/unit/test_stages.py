from backend.domain.stages import (
    CLOSED_STAGES,
    OPEN_STAGES,
    PROBABILITY,
    STAGES,
    is_closed,
    is_open,
    stage_list,
)


def test_stages_are_in_order() -> None:
    assert STAGES == ("new", "qualified", "proposal", "negotiation", "won", "lost")


def test_usual_probabilities() -> None:
    assert PROBABILITY == {
        "new": 10,
        "qualified": 20,
        "proposal": 40,
        "negotiation": 70,
        "won": 100,
        "lost": 0,
    }


def test_open_and_closed() -> None:
    assert OPEN_STAGES == ("new", "qualified", "proposal", "negotiation")
    assert CLOSED_STAGES == ("won", "lost")
    assert all(is_open(s) and not is_closed(s) for s in OPEN_STAGES)
    assert all(is_closed(s) and not is_open(s) for s in CLOSED_STAGES)


def test_stage_list_for_the_api() -> None:
    listed = stage_list()
    assert [s["id"] for s in listed] == list(STAGES)
    assert listed[0] == {"id": "new", "label": "New", "probability": 10, "open": True}
    assert listed[-1]["open"] is False
