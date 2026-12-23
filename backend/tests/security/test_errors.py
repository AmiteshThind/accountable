from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import DataError

from backend.tests.conftest import Api, signed_in

LEAKS = (
    "Traceback",
    'File "',
    "/Users/",
    "site-packages",
    "sqlalchemy",
    "SELECT",
    "INSERT",
    ".py",
    "sqlite3",
)


def _clean(text: str) -> bool:
    return not any(leak in text for leak in LEAKS)


def test_error_replies_are_plain(api: Api) -> None:
    responses = [
        api.get("/api/organizations/999"),
        api.get("/api/organizations/not-a-number"),
        api.post("/api/organizations", json={}),
        api.post("/api/organizations", json={"name": "x", "website": "javascript:x"}),
        api.post("/api/deals", json={"name": "x", "stage": "new", "organization_id": 999}),
        api.client.post("/api/organizations", content="{bad", headers={"Content-Type": "application/json"}),
        api.get("/api/nowhere"),
    ]
    for response in responses:
        assert response.status_code >= 400
        assert _clean(response.text), response.text
        assert isinstance(response.json()["detail"], str)


def test_a_value_the_database_refuses_gets_a_plain_reply(app: FastAPI, client: TestClient) -> None:
    @app.get("/api/too-big")
    def too_big() -> None:
        raise DataError("SELECT 1", {}, Exception("integer out of range"))

    response = client.get("/api/too-big")
    assert response.status_code == 422
    assert _clean(response.text)


def test_unexpected_errors_hide_the_details(app: FastAPI) -> None:
    @app.get("/api/boom")
    def boom() -> None:
        raise RuntimeError("secret at /Users/someone/backend/core/db.py: SELECT * FROM deals")

    with signed_in(app, raise_server_exceptions=False) as client:
        response = client.get("/api/boom")
    assert response.status_code == 500
    assert _clean(response.text)
    assert "secret" not in response.text
    assert response.json()["detail"].startswith("Something went wrong")
    assert response.headers["x-content-type-options"] == "nosniff"
