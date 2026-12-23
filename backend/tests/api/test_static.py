"""The built app: FastAPI serves the frontend as well as the API."""

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.tests.conftest import make_settings, signed_in

PAGE = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def app(tmp_path: Path, db_path: Path) -> FastAPI:
    """The app with a built frontend, in place of the usual fixture without one."""
    built = tmp_path / "dist"
    (built / "assets").mkdir(parents=True)
    (built / "index.html").write_text(PAGE)
    (built / "theme.js").write_text("// theme")
    (built / "assets" / "index-abc123.js").write_text("// app")
    (tmp_path / "secret.txt").write_text("secret")
    return create_app(replace(make_settings(db_path), frontend_dir=built), seed_if_new=False)


@pytest.fixture
def visitor(app: FastAPI) -> TestClient:
    """Someone who hasn't signed in."""
    return TestClient(app, base_url="http://127.0.0.1:8765")


@pytest.mark.parametrize("path", ["/", "/deals", "/deals/12", "/nowhere/at/all"])
def test_every_page_address_gives_the_app(visitor: TestClient, path: str) -> None:
    response = visitor.get(path)
    assert (response.status_code, response.text) == (200, PAGE)
    assert response.headers["cache-control"] == "no-store"
    assert "script-src 'self';" in response.headers["content-security-policy"]


def test_files_are_served_as_what_they_are(visitor: TestClient) -> None:
    script = visitor.get("/assets/index-abc123.js")
    assert script.text == "// app"
    assert script.headers["content-type"].startswith("text/javascript")
    assert "immutable" in script.headers["cache-control"]
    assert script.headers["x-content-type-options"] == "nosniff"
    assert visitor.get("/theme.js").text == "// theme"
    assert visitor.get("/assets/index-old.js").status_code == 404


def test_api_addresses_never_give_the_page(app: FastAPI, visitor: TestClient) -> None:
    person = signed_in(app)
    for path in ("/api", "/api/nowhere", "/api/deals/12/nowhere"):
        assert visitor.get(path).status_code == 401
        response = person.get(path)
        assert response.status_code == 404
        assert response.headers["content-type"] == "application/json"
    assert person.get("/api/deals").json() == []
    assert visitor.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize(
    "path", ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/%2e%2e/%2e%2e/secret.txt", "/..%2fsecret.txt"]
)
def test_addresses_cant_leave_the_built_folder(visitor: TestClient, path: str) -> None:
    assert "secret" not in visitor.get(path).text
