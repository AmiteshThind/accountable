from backend.tests.conftest import Api


def test_deal_timeline_is_newest_first_with_stage_changes(api: Api) -> None:
    deal = api.deal()
    api.activity(deal_id=deal["id"], description="Old", occurred_at="2026-11-01T10:00:00Z")
    api.activity(deal_id=deal["id"], description="Newer", occurred_at="2026-12-01T10:00:00Z")
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    timeline = api.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [a["description"] for a in timeline] == ["Moved from New to Proposal", "Newer", "Old"]
    assert api.get("/api/deals/999/timeline").status_code == 404


def test_contact_timeline_includes_their_deals(api: Api) -> None:
    org = api.org()
    priya = api.contact(name="Priya", organization_id=org["id"])
    marcus = api.contact(name="Marcus", organization_id=org["id"])
    deal = api.deal(organization_id=org["id"], contact_id=priya["id"], name="Cloud migration")
    api.activity(contact_id=priya["id"], description="On Priya", occurred_at="2026-12-01T10:00:00Z")
    api.activity(deal_id=deal["id"], description="On the deal", occurred_at="2026-12-10T10:00:00Z")
    api.activity(contact_id=marcus["id"], description="On Marcus", occurred_at="2026-12-11T10:00:00Z")

    timeline = api.get(f"/api/contacts/{priya['id']}/timeline").json()
    assert [a["description"] for a in timeline] == ["On the deal", "On Priya"]
    assert timeline[0]["record"]["name"] == "Cloud migration"

    # Decision 5: it follows the deal's current main contact.
    api.patch(f"/api/deals/{deal['id']}", json={"contact_id": marcus["id"]})
    assert [a["description"] for a in api.get(f"/api/contacts/{priya['id']}/timeline").json()] == ["On Priya"]
    marcus_timeline = api.get(f"/api/contacts/{marcus['id']}/timeline").json()
    assert [a["description"] for a in marcus_timeline] == ["On Marcus", "On the deal"]
    assert api.get("/api/contacts/999/timeline").status_code == 404
