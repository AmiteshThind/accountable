"""A fresh temporary database and test client for each test, with a pinned "today"."""

from collections.abc import Iterator
from dataclasses import replace
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from backend.app import create_app
from backend.core.config import load_settings

TODAY = date(2026, 12, 21)


class Api:
    """The test client, sending `?today=` on every request like the browser does."""

    def __init__(self, client: TestClient, today: date) -> None:
        self.client = client
        self.today = today

    def _params(self, kwargs: dict[str, Any]) -> dict[str, Any]:
        params = dict(kwargs.pop("params", None) or {})
        params.setdefault("today", self.today.isoformat())
        kwargs["params"] = params
        return kwargs

    def get(self, path: str, **kwargs: Any) -> Any:
        return self.client.get(path, **self._params(kwargs))

    def post(self, path: str, **kwargs: Any) -> Any:
        return self.client.post(path, **self._params(kwargs))

    def patch(self, path: str, **kwargs: Any) -> Any:
        return self.client.patch(path, **self._params(kwargs))

    def delete(self, path: str, **kwargs: Any) -> Any:
        return self.client.delete(path, **self._params(kwargs))

    # Factories
    def org(self, **values: Any) -> dict[str, Any]:
        body = {"name": "Acme Ltd", **values}
        response = self.post("/api/organizations", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def contact(self, **values: Any) -> dict[str, Any]:
        body = {"name": "Pat Doe", **values}
        response = self.post("/api/contacts", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def deal(self, **values: Any) -> dict[str, Any]:
        if "organization_id" not in values:
            values["organization_id"] = self.org()["id"]
        body = {"name": "Big deal", "stage": "new", **values}
        response = self.post("/api/deals", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def activity(self, **values: Any) -> dict[str, Any]:
        body = {
            "type": "note",
            "description": "Spoke to them",
            "occurred_at": "2026-12-20T10:00:00Z",
            **values,
        }
        response = self.post("/api/activities", json=body)
        assert response.status_code == 201, response.text
        return response.json()


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "test.db"


@pytest.fixture
def app(db_path: Path) -> FastAPI:
    settings = replace(load_settings(), db_path=db_path)
    return create_app(settings, seed_if_new=False)


@pytest.fixture
def engine(app: FastAPI) -> Engine:
    return app.state.engine


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, base_url="http://127.0.0.1:8765") as test_client:
        yield test_client
    app.state.engine.dispose()


@pytest.fixture
def api(client: TestClient) -> Api:
    return Api(client, TODAY)
