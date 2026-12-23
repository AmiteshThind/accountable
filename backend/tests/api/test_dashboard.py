"""Dashboard figures against hand-counted data. Today is pinned to Dec 21, 2026."""

from typing import Any

import pytest

from backend.features.dashboard.service import last_12_months
from backend.tests.conftest import TODAY, Api


@pytest.fixture
def world(api: Api) -> dict[str, Any]:
    org = api.org(name="Acme")
    contact = api.contact(name="Pat", organization_id=org["id"])

    def deal(**v: Any) -> dict[str, Any]:
        return api.deal(organization_id=org["id"], **v)

    deal(name="Won Dec 1", stage="won", value=10_000, close_date="2026-12-05")
    deal(name="Won Dec 2", stage="won", value=5_000, close_date="2026-12-20")
    deal(name="Won Nov", stage="won", value=20_000, close_date="2026-11-10")
    deal(name="Won Jan", stage="won", value=1_000, close_date="2026-01-15")
    deal(name="Won too old", stage="won", value=99_000, close_date="2025-12-15")
    deal(name="Lost Dec", stage="lost", value=7_000, close_date="2026-12-01")
    deal(name="Lost Mar", stage="lost", value=4_000, close_date="2026-03-03")
    deal(name="New one", stage="new", value=10_000)
    proposal = deal(name="Proposal one", stage="proposal", value=50_000)
    deal(name="Negotiation one", stage="negotiation", value=20_000, probability=50)

    def follow(due: str, done: bool = False, **record: Any) -> None:
        api.activity(
            follow_up_date=due,
            done=done,
            description=f"Due {due}",
            **(record or {"contact_id": contact["id"]}),
        )

    follow("2026-12-20")
    follow("2026-12-10", deal_id=proposal["id"])
    follow("2026-12-01", done=True)
    follow("2026-12-21")
    follow("2026-12-27")
    follow("2027-01-04")
    follow("2027-01-05")
    return {"org": org, "contact": contact, "proposal": proposal}


def test_key_figures(api: Api, world: dict) -> None:
    figures = api.get("/api/dashboard").json()["key_figures"]
    assert figures == {
        "won_this_month": 15_000,
        "won_last_month": 20_000,
        "won_change_percent": -25.0,
        "open_value": 80_000,
        "open_count": 3,
        "expected_revenue": 31_000,
        "deals_won_this_month": 2,
        "deals_closed_this_month": 3,
        "overdue_follow_ups": 2,
        "follow_ups_due_this_week": 2,
    }


def test_both_12_month_series_including_empty_months(api: Api, world: dict) -> None:
    data = api.get("/api/dashboard").json()
    series = {m["month"]: m for m in data["series"]}
    assert list(series) == [f"2026-{m:02d}" for m in range(1, 13)]
    assert series["2026-01"] == {"month": "2026-01", "revenue_won": 1_000, "won": 1, "lost": 0}
    assert series["2026-02"] == {"month": "2026-02", "revenue_won": 0, "won": 0, "lost": 0}
    assert series["2026-03"]["lost"] == 1
    assert series["2026-11"]["revenue_won"] == 20_000
    assert series["2026-12"] == {"month": "2026-12", "revenue_won": 15_000, "won": 2, "lost": 1}
    assert data["totals_12_months"] == {"revenue_won": 36_000, "won": 4, "lost": 2}


def test_funnel(api: Api, world: dict) -> None:
    funnel = api.get("/api/dashboard").json()["funnel"]
    assert [(f["stage"], f["count"], f["value"], f["expected"]) for f in funnel] == [
        ("new", 1, 10_000, 1_000),
        ("qualified", 0, 0, 0),
        ("proposal", 1, 50_000, 20_000),
        ("negotiation", 1, 20_000, 10_000),
    ]
    assert funnel[0]["label"] == "New"


def test_follow_up_groups(api: Api, world: dict) -> None:
    groups = api.get("/api/dashboard").json()["follow_ups"]
    assert [a["follow_up_date"] for a in groups["overdue"]] == ["2026-12-10", "2026-12-20"]
    assert [a["follow_up_date"] for a in groups["upcoming"]] == ["2026-12-21", "2026-12-27", "2027-01-04"]
    assert groups["overdue"][0]["record"]["name"] == "Proposal one"


def test_recent_activity_order_and_limit(api: Api, world: dict) -> None:
    for day in range(1, 4):
        api.activity(contact_id=world["contact"]["id"], occurred_at=f"2026-12-0{day}T10:00:00Z")
    recent = api.get("/api/dashboard").json()["recent_activity"]
    assert len(recent) == 8
    stamps = [a["occurred_at"] for a in recent]
    assert stamps == sorted(stamps, reverse=True)
    api.patch(f"/api/deals/{world['proposal']['id']}", json={"stage": "negotiation"})
    newest = api.get("/api/dashboard").json()["recent_activity"][0]
    assert newest["type"] == "stage_change"
    assert newest["record"] == {
        "kind": "deal",
        "id": world["proposal"]["id"],
        "name": "Proposal one",
        "organization_name": "Acme",
    }


def test_changes_after_a_deal_is_won_or_a_follow_up_is_added(api: Api, world: dict) -> None:
    api.post(f"/api/deals/{world['proposal']['id']}/move", json={"stage": "won"})
    api.activity(contact_id=world["contact"]["id"], follow_up_date="2026-12-22")
    data = api.get("/api/dashboard").json()
    figures = data["key_figures"]
    assert figures["won_this_month"] == 65_000
    assert figures["deals_won_this_month"] == 3
    assert figures["open_value"] == 30_000
    assert figures["expected_revenue"] == 11_000
    assert figures["follow_ups_due_this_week"] == 3
    # The overdue follow-up on the deal stays until it's marked done.
    assert figures["overdue_follow_ups"] == 2
    overdue_id = data["follow_ups"]["overdue"][0]["id"]
    api.patch(f"/api/activities/{overdue_id}", json={"done": True})
    assert api.get("/api/dashboard").json()["key_figures"]["overdue_follow_ups"] == 1


def test_no_change_percent_without_last_month(api: Api) -> None:
    figures = api.get("/api/dashboard").json()["key_figures"]
    assert figures["won_change_percent"] is None
    assert figures["open_value"] == 0


def test_today_comes_from_the_browser(api: Api) -> None:
    assert api.get("/api/dashboard", params={"today": "2027-03-02"}).json()["today"] == "2027-03-02"


def test_last_12_months_crosses_the_year() -> None:
    months = last_12_months(TODAY.replace(month=2, day=28))
    assert months[0].isoformat() == "2025-03-01"
    assert months[-1].isoformat() == "2026-02-01"


def test_a_very_large_pipeline_adds_up(api: Api) -> None:
    org = api.org()
    for _ in range(3):
        api.deal(organization_id=org["id"], stage="negotiation", value=1_000_000_000)
    figures = api.get("/api/dashboard").json()["key_figures"]
    assert figures["open_value"] == 3_000_000_000
    assert figures["expected_revenue"] == 2_100_000_000
