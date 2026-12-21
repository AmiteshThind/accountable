from typing import Any

from sqlalchemy import Engine, func, select

from backend.core.schema import activities, contacts, deals, organizations
from backend.tests.conftest import Api


def _counts(engine: Engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {
            t.name: conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in (organizations, contacts, deals, activities)
        }


def _world(api: Api) -> dict[str, Any]:
    """Two organizations with contacts, deals and activities, so we can check nothing else goes."""
    out: dict[str, Any] = {}
    for name in ("Doomed", "Safe"):
        org = api.org(name=name)
        c1 = api.contact(organization_id=org["id"], name=f"{name} 1")
        c2 = api.contact(organization_id=org["id"], name=f"{name} 2")
        d1 = api.deal(organization_id=org["id"], contact_id=c1["id"], name=f"{name} deal 1")
        d2 = api.deal(organization_id=org["id"], name=f"{name} deal 2")
        api.activity(contact_id=c1["id"])
        api.activity(contact_id=c2["id"])
        api.activity(deal_id=d1["id"])
        api.activity(deal_id=d2["id"])
        api.patch(f"/api/deals/{d1['id']}", json={"stage": "qualified"})  # adds a stage change
        out[name] = {"org": org, "contacts": [c1, c2], "deals": [d1, d2]}
    out["loose"] = api.contact(name="No organization")
    api.activity(contact_id=out["loose"]["id"])
    return out


def test_d1_deleting_an_organization(api: Api, engine: Engine) -> None:
    world = _world(api)
    before = _counts(engine)
    org_id = world["Doomed"]["org"]["id"]
    impact = api.get(f"/api/organizations/{org_id}/delete-impact").json()
    assert impact == {"contacts": 2, "deals": 2, "activities": 5}
    assert api.delete(f"/api/organizations/{org_id}").status_code == 204
    after = _counts(engine)
    assert before["organizations"] - after["organizations"] == 1
    assert before["contacts"] - after["contacts"] == impact["contacts"]
    assert before["deals"] - after["deals"] == impact["deals"]
    assert before["activities"] - after["activities"] == impact["activities"]
    assert api.get(f"/api/organizations/{world['Safe']['org']['id']}").status_code == 200
    assert api.get(f"/api/contacts/{world['loose']['id']}").status_code == 200


def test_d1_counts_a_contacts_activity_on_another_orgs_deal_once(api: Api) -> None:
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(organization_id=org["id"], contact_id=contact["id"])
    api.activity(deal_id=deal["id"])
    api.activity(contact_id=contact["id"])
    assert api.get(f"/api/organizations/{org['id']}/delete-impact").json()["activities"] == 2


def test_d2_deleting_a_contact(api: Api, engine: Engine) -> None:
    world = _world(api)
    contact = world["Doomed"]["contacts"][0]
    deal = world["Doomed"]["deals"][0]
    impact = api.get(f"/api/contacts/{contact['id']}/delete-impact").json()
    assert impact == {"activities": 1, "deals_unlinked": 1}
    before = _counts(engine)
    assert api.delete(f"/api/contacts/{contact['id']}").status_code == 204
    after = _counts(engine)
    assert before["activities"] - after["activities"] == impact["activities"]
    assert before["deals"] == after["deals"]
    assert before["contacts"] - after["contacts"] == 1
    remaining = api.get(f"/api/deals/{deal['id']}").json()
    assert remaining["contact_id"] is None
    # The deal's own activities stay.
    assert len(api.get(f"/api/deals/{deal['id']}/timeline").json()) == 2


def test_d3_deleting_a_deal(api: Api, engine: Engine) -> None:
    world = _world(api)
    deal = world["Doomed"]["deals"][0]
    impact = api.get(f"/api/deals/{deal['id']}/delete-impact").json()
    assert impact == {"activities": 2}  # one logged, one stage change
    before = _counts(engine)
    assert api.delete(f"/api/deals/{deal['id']}").status_code == 204
    after = _counts(engine)
    assert before["activities"] - after["activities"] == 2
    assert before["deals"] - after["deals"] == 1
    assert before["contacts"] == after["contacts"]
    assert api.get("/api/deals/999/delete-impact").status_code == 404
    assert api.delete("/api/deals/999").status_code == 404


def test_d4_deleting_an_activity(api: Api, engine: Engine) -> None:
    world = _world(api)
    contact = world["Doomed"]["contacts"][1]
    entry = api.get(f"/api/contacts/{contact['id']}/timeline").json()[0]
    before = _counts(engine)
    assert api.delete(f"/api/activities/{entry['id']}").status_code == 204
    after = _counts(engine)
    assert before["activities"] - after["activities"] == 1
    assert {k: v for k, v in before.items() if k != "activities"} == {
        k: v for k, v in after.items() if k != "activities"
    }


def test_unknown_ids(api: Api) -> None:
    assert api.get("/api/contacts/999/delete-impact").status_code == 404
    assert api.delete("/api/contacts/999").status_code == 404
