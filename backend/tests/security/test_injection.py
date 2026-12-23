import pytest
from sqlalchemy import Engine, inspect

from backend.tests.conftest import Api

NASTY = [
    "'; DROP TABLE organizations; --",
    "Robert'); DELETE FROM deals; --",
    '" OR 1=1 --',
    "1; UPDATE contacts SET status='customer'",
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "%' UNION SELECT name FROM sqlite_master --",
]


@pytest.mark.parametrize("text", NASTY)
def test_text_is_stored_and_returned_as_plain_text(api: Api, engine: Engine, text: str) -> None:
    org = api.org(name=text, industry=text, notes=text)
    contact = api.contact(name=text, job_title=text, phone=text[:50], organization_id=org["id"])
    deal = api.deal(name=text, organization_id=org["id"], contact_id=contact["id"])
    activity = api.activity(description=text, deal_id=deal["id"])
    assert api.get(f"/api/organizations/{org['id']}").json()["notes"] == text
    assert api.get(f"/api/contacts/{contact['id']}").json()["name"] == text.strip()
    assert api.get(f"/api/deals/{deal['id']}").json()["name"] == text.strip()
    assert activity["description"] == text.strip()
    assert set(inspect(engine).get_table_names()) >= {"organizations", "contacts", "deals", "activities"}
    assert len(api.get("/api/organizations").json()) == 1


@pytest.mark.parametrize("text", NASTY)
def test_injection_in_query_strings_and_paths(api: Api, text: str) -> None:
    api.org()
    assert api.get("/api/organizations", params={"q": text, "sort": text}).status_code == 200
    assert api.get("/api/dashboard", params={"today": text}).status_code == 422
    assert api.get(f"/api/organizations/{text}").status_code in (404, 422)
    assert len(api.get("/api/organizations").json()) == 1


def test_null_characters_are_refused(api: Api) -> None:
    """Postgres can't store them."""
    org = api.org()
    for field in ("name", "website", "industry", "notes"):
        response = api.patch(f"/api/organizations/{org['id']}", json={field: "a\u0000b"})
        assert response.status_code == 422
        assert "can't be saved" in response.json()["fields"][field]
