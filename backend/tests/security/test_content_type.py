import pytest

from backend.tests.conftest import Api

WRITES = [
    ("post", "/api/organizations"),
    ("patch", "/api/organizations/{org}"),
    ("post", "/api/contacts"),
    ("patch", "/api/contacts/{contact}"),
    ("post", "/api/deals"),
    ("patch", "/api/deals/{deal}"),
    ("post", "/api/deals/{deal}/move"),
    ("post", "/api/activities"),
    ("patch", "/api/activities/{activity}"),
]


@pytest.fixture
def ids(api: Api) -> dict[str, int]:
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(organization_id=org["id"])
    activity = api.activity(contact_id=contact["id"])
    return {"org": org["id"], "contact": contact["id"], "deal": deal["id"], "activity": activity["id"]}


@pytest.mark.parametrize(("method", "path"), WRITES)
@pytest.mark.parametrize(
    ("content_type", "body"),
    [
        ("text/plain", '{"name": "x"}'),
        ("application/x-www-form-urlencoded", "name=x"),
        (
            "multipart/form-data; boundary=x",
            '--x\r\nContent-Disposition: form-data; name="name"\r\n\r\nx\r\n--x--',
        ),
        (None, '{"name": "x"}'),
    ],
)
def test_non_json_writes_are_refused(
    api: Api, ids: dict, method: str, path: str, content_type: str | None, body: str
) -> None:
    headers = {"Content-Type": content_type} if content_type else {}
    response = getattr(api.client, method)(path.format(**ids), content=body, headers=headers)
    assert response.status_code == 415
    assert "JSON" in response.json()["detail"]


def test_delete_with_a_non_json_body_is_refused(api: Api, ids: dict) -> None:
    response = api.client.request(
        "DELETE", f"/api/organizations/{ids['org']}", content="x=1", headers={"Content-Type": "text/plain"}
    )
    assert response.status_code == 415
    assert api.get(f"/api/organizations/{ids['org']}").status_code == 200


def test_delete_without_a_body_is_fine(api: Api, ids: dict) -> None:
    assert api.delete(f"/api/activities/{ids['activity']}").status_code == 204


def test_json_with_charset_is_fine(api: Api) -> None:
    response = api.client.post(
        "/api/organizations",
        content='{"name": "ok"}',
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    assert response.status_code == 201


def test_invalid_json_gets_a_plain_message(api: Api) -> None:
    response = api.client.post(
        "/api/organizations", content="{not json", headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "The request body isn't valid JSON."
