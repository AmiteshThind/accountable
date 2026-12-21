from fastapi.testclient import TestClient

from backend.features.deals.positions import position_between
from backend.tests.conftest import TODAY, Api


def _column(api: Api, stage: str) -> list[str]:
    deals = [d for d in api.get("/api/deals").json() if d["stage"] == stage]
    deals.sort(key=lambda d: (d["position"], d["id"]))
    return [d["name"] for d in deals]


def _board(api: Api) -> dict[str, dict]:
    org = api.org()
    made = {}
    # Added one by one, each new card goes to the top, so add in reverse.
    for name in ("C", "B", "A"):
        made[name] = api.deal(organization_id=org["id"], name=name, stage="new")
    for name in ("Z", "Y"):
        made[name] = api.deal(organization_id=org["id"], name=name, stage="proposal")
    return made


def test_new_cards_go_to_the_top(api: Api) -> None:
    _board(api)
    assert _column(api, "new") == ["A", "B", "C"]
    assert _column(api, "proposal") == ["Y", "Z"]


def test_move_within_a_column(api: Api) -> None:
    d = _board(api)
    moved = api.post(
        f"/api/deals/{d['A']['id']}/move",
        json={"stage": "new", "before_id": d["B"]["id"], "after_id": d["C"]["id"]},
    )
    assert moved.status_code == 200
    assert _column(api, "new") == ["B", "A", "C"]
    # To the bottom.
    api.post(f"/api/deals/{d['B']['id']}/move", json={"stage": "new", "before_id": d["C"]["id"]})
    assert _column(api, "new") == ["A", "C", "B"]
    # To the top.
    api.post(f"/api/deals/{d['B']['id']}/move", json={"stage": "new", "after_id": d["A"]["id"]})
    assert _column(api, "new") == ["B", "A", "C"]
    # No stage change entry for a move within the column.
    assert api.get(f"/api/deals/{d['B']['id']}/timeline").json() == []


def test_move_between_columns(api: Api) -> None:
    d = _board(api)
    moved = api.post(
        f"/api/deals/{d['B']['id']}/move",
        json={"stage": "proposal", "before_id": d["Y"]["id"], "after_id": d["Z"]["id"]},
    ).json()
    assert moved["stage"] == "proposal"
    assert moved["probability"] == 40
    assert _column(api, "proposal") == ["Y", "B", "Z"]
    assert _column(api, "new") == ["A", "C"]
    timeline = api.get(f"/api/deals/{d['B']['id']}/timeline").json()
    assert timeline[0]["description"] == "Moved from New to Proposal"

    won = api.post(f"/api/deals/{d['B']['id']}/move", json={"stage": "won"}).json()
    assert won["close_date"] == TODAY.isoformat()
    assert won["probability"] == 100


def test_lands_between_its_neighbours(api: Api) -> None:
    d = _board(api)
    a, b = api.get(f"/api/deals/{d['A']['id']}").json(), api.get(f"/api/deals/{d['B']['id']}").json()
    moved = api.post(
        f"/api/deals/{d['C']['id']}/move", json={"stage": "new", "before_id": a["id"], "after_id": b["id"]}
    ).json()
    assert a["position"] < moved["position"] < b["position"]


def test_renumbers_after_many_moves(api: Api) -> None:
    d = _board(api)
    # Keep putting C between A and B, then B between A and C, halving the gap each time.
    order = [("C", "A", "B"), ("B", "A", "C")]
    for i in range(80):
        mover, above, below = order[i % 2]
        response = api.post(
            f"/api/deals/{d[mover]['id']}/move",
            json={"stage": "new", "before_id": d[above]["id"], "after_id": d[below]["id"]},
        )
        assert response.status_code == 200
        expected = ["A", mover, below]
        assert _column(api, "new") == expected
    positions = sorted(x["position"] for x in api.get("/api/deals").json() if x["stage"] == "new")
    assert len(set(positions)) == 3


def test_order_survives_a_reread(api: Api, client: TestClient) -> None:
    d = _board(api)
    api.post(f"/api/deals/{d['C']['id']}/move", json={"stage": "new", "after_id": d["A"]["id"]})
    fresh = Api(client, TODAY)
    assert _column(fresh, "new") == ["C", "A", "B"]


def test_refused_moves(api: Api) -> None:
    d = _board(api)
    stale = api.post(f"/api/deals/{d['A']['id']}/move", json={"stage": "proposal", "before_id": d["B"]["id"]})
    assert stale.status_code == 422
    assert "Refresh" in stale.json()["detail"]
    itself = api.post(f"/api/deals/{d['A']['id']}/move", json={"stage": "new", "before_id": d["A"]["id"]})
    assert itself.status_code == 422
    wrong_order = api.post(
        f"/api/deals/{d['B']['id']}/move",
        json={"stage": "new", "before_id": d["C"]["id"], "after_id": d["A"]["id"]},
    )
    assert wrong_order.status_code == 422
    assert api.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404
    assert api.post(f"/api/deals/{d['A']['id']}/move", json={"stage": "nowhere"}).status_code == 422


def test_position_between() -> None:
    assert position_between(None, None) == 0.0
    assert position_between(None, 10.0) == 10.0 - 1024
    assert position_between(10.0, None) == 10.0 + 1024
    assert position_between(1.0, 2.0) == 1.5
    assert position_between(1.0, 1.0 + 1e-7) is None
