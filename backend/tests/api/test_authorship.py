"""Who added and last changed each record (W1-W3, W6). Jane is `api` and Sam is `sams_api`."""

from collections.abc import Callable
from typing import Any

import pytest
from fastapi import FastAPI
from sqlalchemy import Engine, insert, select

from backend.core.auth import Person
from backend.core.clock import utc_now
from backend.core.schema import organizations, people
from backend.tests.conftest import JANE, TODAY, Api, signed_in

KINDS: dict[str, tuple[Callable[[Api], dict[str, Any]], dict[str, Any]]] = {
    "organizations": (lambda api: api.org(), {"name": "Changed"}),
    "contacts": (lambda api: api.contact(), {"name": "Changed"}),
    "deals": (lambda api: api.deal(), {"value": 500}),
    "activities": (lambda api: api.activity(contact_id=api.contact()["id"]), {"done": True}),
}


def authors(record: dict[str, Any]) -> tuple[str | None, str | None]:
    return record["created_by"], record["updated_by"]


@pytest.mark.parametrize("kind", KINDS)
def test_records_keep_who_added_and_last_changed_them(api: Api, sams_api: Api, kind: str) -> None:
    add, change = KINDS[kind]
    record = add(api)
    assert authors(record) == ("Jane Smith", "Jane Smith")
    changed = sams_api.patch(f"/api/{kind}/{record['id']}", json=change).json()
    assert authors(changed) == ("Jane Smith", "Sam Lee")


@pytest.mark.parametrize("kind", KINDS)
def test_a_request_cant_say_who_made_it(api: Api, kind: str) -> None:
    add, _ = KINDS[kind]
    record = add(api)
    for field in ("created_by", "updated_by"):
        assert api.patch(f"/api/{kind}/{record['id']}", json={field: "Someone Else"}).status_code == 422
        assert api.post(f"/api/{kind}", json={"name": "x", field: "Someone Else"}).status_code == 422


def test_moving_a_deal_is_a_change_and_its_entry_belongs_to_whoever_moved_it(api: Api, sams_api: Api) -> None:
    deal = api.deal()
    move = {"stage": "proposal", "before_id": None, "after_id": None}
    assert authors(sams_api.post(f"/api/deals/{deal['id']}/move", json=move).json()) == (
        "Jane Smith",
        "Sam Lee",
    )
    [entry] = api.get(f"/api/deals/{deal['id']}/timeline").json()
    assert (entry["type"], entry["created_by"]) == ("stage_change", "Sam Lee")


def test_side_effects_arent_changes(api: Api, sams_api: Api) -> None:
    contact = api.contact(organization_id=api.org()["id"])
    deal = api.deal(organization_id=contact["organization_id"], contact_id=contact["id"])
    sams_api.delete(f"/api/contacts/{contact['id']}")
    after = api.get(f"/api/deals/{deal['id']}").json()
    assert after["contact_id"] is None
    assert authors(after) == ("Jane Smith", "Jane Smith")


def test_reading_doesnt_record_anyone(api: Api, engine: Engine) -> None:
    api.get("/api/dashboard")
    with engine.connect() as conn:
        assert conn.execute(select(people)).all() == []


def test_a_name_follows_a_changed_email(api: Api, app: FastAPI) -> None:
    org = api.org()
    renamed = Api(signed_in(app, Person(id=JANE.id, email="jane.jones@example.com")), TODAY)
    renamed.org()
    assert api.get(f"/api/organizations/{org['id']}").json()["created_by"] == "Jane Jones"


def test_records_without_an_author_say_so(api: Api, engine: Engine) -> None:
    """Sample data (Decision 20)."""
    now = utc_now()
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(id=1, name="Sample", created_at=now, updated_at=now))
    assert authors(api.get("/api/organizations/1").json()) == (None, None)
    changed = api.patch("/api/organizations/1", json={"industry": "Tools"}).json()
    assert authors(changed) == (None, "Jane Smith")


def test_names_show_on_dashboard_activities(api: Api) -> None:
    api.activity(contact_id=api.contact()["id"], follow_up_date=TODAY.isoformat())
    dashboard = api.get("/api/dashboard").json()
    assert dashboard["recent_activity"][0]["created_by"] == "Jane Smith"
    assert dashboard["follow_ups"]["upcoming"][0]["created_by"] == "Jane Smith"
