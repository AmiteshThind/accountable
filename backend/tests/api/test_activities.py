from datetime import datetime

import pytest
from sqlalchemy import Engine, select

from backend.core.schema import activities
from backend.features.activities import service
from backend.tests.conftest import Api


def test_log_notes_calls_and_emails_on_contacts_and_deals(api: Api) -> None:
    contact = api.contact()
    deal = api.deal()
    for kind in ("note", "call", "email"):
        on_contact = api.activity(type=kind, contact_id=contact["id"], follow_up_date="2026-12-28")
        assert on_contact["type"] == kind
        assert on_contact["record"] == {
            "kind": "contact",
            "id": contact["id"],
            "name": "Pat Doe",
            "organization_name": None,
        }
        assert on_contact["follow_up_date"] == "2026-12-28"
        assert on_contact["done"] is False
        on_deal = api.activity(type=kind, deal_id=deal["id"])
        assert on_deal["record"]["kind"] == "deal"
        assert on_deal["record"]["organization_name"] == "Acme Ltd"


def test_occurred_at_is_stored_in_utc(api: Api) -> None:
    contact = api.contact()
    logged = api.activity(contact_id=contact["id"], occurred_at="2026-12-20T09:30:00-05:00")
    assert logged["occurred_at"] == "2026-12-20T14:30:00Z"
    naive = api.activity(contact_id=contact["id"], occurred_at="2026-12-20T09:30:00")
    assert naive["occurred_at"] == "2026-12-20T09:30:00Z"


def test_edit_and_mark_done(api: Api) -> None:
    contact = api.contact()
    logged = api.activity(contact_id=contact["id"], follow_up_date="2026-12-24")
    edited = api.patch(
        f"/api/activities/{logged['id']}", json={"description": "Changed", "type": "call"}
    ).json()
    assert (edited["description"], edited["type"]) == ("Changed", "call")
    assert api.patch(f"/api/activities/{logged['id']}", json={"done": True}).json()["done"] is True
    assert api.patch(f"/api/activities/{logged['id']}", json={"done": False}).json()["done"] is False
    cleared = api.patch(f"/api/activities/{logged['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None
    moved = api.patch(f"/api/activities/{logged['id']}", json={"occurred_at": "2026-12-01T08:00:00Z"}).json()
    assert moved["occurred_at"] == "2026-12-01T08:00:00Z"


def test_delete(api: Api, engine: Engine) -> None:
    contact = api.contact()
    keep = api.activity(contact_id=contact["id"])
    gone = api.activity(contact_id=contact["id"])
    assert api.delete(f"/api/activities/{gone['id']}").status_code == 204
    with engine.connect() as conn:
        assert conn.execute(select(activities.c.id)).scalars().all() == [keep["id"]]
    assert api.delete(f"/api/activities/{gone['id']}").status_code == 404


def test_bad_input(api: Api) -> None:
    contact = api.contact()
    deal = api.deal()
    base = {"type": "note", "description": "x", "occurred_at": "2026-12-20T10:00:00Z"}
    assert api.post("/api/activities", json=base).status_code == 422
    both = api.post("/api/activities", json={**base, "contact_id": contact["id"], "deal_id": deal["id"]})
    assert both.status_code == 422
    assert both.json()["detail"] == "Log the activity on either a contact or a deal."
    assert api.post("/api/activities", json={**base, "contact_id": 999}).status_code == 422
    assert api.post("/api/activities", json={**base, "deal_id": 999}).status_code == 422
    assert (
        api.post("/api/activities", json={**base, "type": "meeting", "deal_id": deal["id"]}).status_code
        == 422
    )
    assert (
        api.post("/api/activities", json={**base, "type": "stage_change", "deal_id": deal["id"]}).status_code
        == 422
    )
    assert (
        api.post("/api/activities", json={**base, "description": " ", "deal_id": deal["id"]}).status_code
        == 422
    )
    no_time = {"type": "note", "description": "x", "deal_id": deal["id"]}
    assert api.post("/api/activities", json=no_time).json()["detail"] == "When it happened is required."
    logged = api.activity(deal_id=deal["id"])
    assert api.patch(f"/api/activities/{logged['id']}", json={"description": None}).status_code == 422
    assert api.patch(f"/api/activities/{logged['id']}", json={"deal_id": 3}).status_code == 422
    assert api.patch("/api/activities/999", json={"done": True}).status_code == 404


def test_stage_changes_cant_be_edited_or_deleted(api: Api) -> None:
    deal = api.deal()
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    entry = api.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    assert entry["type"] == "stage_change"
    refused = api.patch(f"/api/activities/{entry['id']}", json={"description": "Hacked"})
    assert refused.status_code == 422
    assert "can't be edited or deleted" in refused.json()["detail"]
    assert api.delete(f"/api/activities/{entry['id']}").status_code == 422
    assert (
        api.get(f"/api/deals/{deal['id']}/timeline").json()[0]["description"] == "Moved from New to Qualified"
    )


def test_a_change_updates_when_it_last_changed(api: Api, monkeypatch: pytest.MonkeyPatch) -> None:
    logged = api.activity(contact_id=api.contact()["id"])
    assert logged["updated_at"] == logged["created_at"]
    monkeypatch.setattr(service, "utc_now", lambda: datetime(2027, 1, 5, 8, 0))
    done = api.patch(f"/api/activities/{logged['id']}", json={"done": True}).json()
    assert done["updated_at"] == "2027-01-05T08:00:00Z"
    assert done["created_at"] == logged["created_at"]
