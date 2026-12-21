import json

import pytest

from backend.tests.conftest import Api


def test_bodies_over_1mb_are_refused(api: Api) -> None:
    big = json.dumps({"name": "x", "notes": "a" * (1024 * 1024)})
    response = api.client.post(
        "/api/organizations", content=big, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 413
    assert "1 MB" in response.json()["detail"]


def test_bodies_over_1mb_without_a_length_are_refused(api: Api) -> None:
    def chunks():
        for _ in range(20):
            yield b"a" * 65536

    response = api.client.post(
        "/api/organizations", content=chunks(), headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 413


@pytest.mark.parametrize(
    ("path", "field", "limit"),
    [
        ("/api/organizations", "name", 200),
        ("/api/organizations", "industry", 100),
        ("/api/organizations", "notes", 5000),
        ("/api/contacts", "name", 200),
        ("/api/contacts", "phone", 50),
        ("/api/contacts", "job_title", 200),
        ("/api/deals", "name", 200),
    ],
)
def test_text_fields_over_their_limit_are_refused(api: Api, path: str, field: str, limit: int) -> None:
    body: dict = {"name": "ok"}
    if path == "/api/deals":
        body.update(organization_id=api.org()["id"], stage="new")
    ok = api.post(path, json={**body, field: "x" * limit})
    assert ok.status_code == 201, ok.text
    too_long = api.post(path, json={**body, field: "x" * (limit + 1)})
    assert too_long.status_code == 422
    assert f"{limit} characters or fewer" in too_long.json()["detail"]


def test_email_and_website_limits(api: Api) -> None:
    long_email = "a" * 250 + "@b.co"
    assert api.post("/api/contacts", json={"name": "x", "email": long_email}).status_code == 422
    long_site = "https://example.com/" + "a" * 2048
    assert api.post("/api/organizations", json={"name": "x", "website": long_site}).status_code == 422


def test_description_and_value_limits(api: Api) -> None:
    contact = api.contact()
    body = {"type": "note", "contact_id": contact["id"], "occurred_at": "2026-12-20T10:00:00Z"}
    assert api.post("/api/activities", json={**body, "description": "x" * 5000}).status_code == 201
    assert api.post("/api/activities", json={**body, "description": "x" * 5001}).status_code == 422
    org = api.org()
    deal = {"name": "x", "organization_id": org["id"], "stage": "new"}
    assert api.post("/api/deals", json={**deal, "value": 1_000_000_000}).status_code == 201
    too_much = api.post("/api/deals", json={**deal, "value": 1_000_000_001})
    assert too_much.status_code == 422
    assert "1000000000 or less" in too_much.json()["detail"]
