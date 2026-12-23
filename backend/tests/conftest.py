"""A fresh temporary database and test client for each test, with a pinned "today"."""

import json
import os
import shutil
import socket
import time
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import Engine

from backend.app import create_app
from backend.core import auth
from backend.core.auth import Person
from backend.core.config import LOCAL_HOSTS, Settings
from backend.core.db import make_engine, migration_conn
from backend.migrations import migrate

TODAY = date(2026, 12, 21)
SLOWEST_TEST_SECONDS = 1.0

SUPABASE_URL = "http://127.0.0.1:9"
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
KEY_ID = "test-key"
JANE = Person(id="11111111-1111-4111-8111-111111111111", email="jane.smith@example.com")
SAM = Person(id="22222222-2222-4222-8222-222222222222", email="sam.lee@example.com")


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo[None]) -> Any:
    """Slow tests fail here because CI's machine is much slower. CI itself is let off."""
    report = yield
    too_slow = call.when != "teardown" and call.duration > SLOWEST_TEST_SECONDS
    if too_slow and report.passed and not os.environ.get("CI"):
        report.outcome = "failed"
        report.longrepr = f"{item.nodeid} took {call.duration:.2f}s. The limit is {SLOWEST_TEST_SECONDS}s."
    return report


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


@pytest.fixture(autouse=True)
def stay_on_this_computer(monkeypatch: pytest.MonkeyPatch) -> None:
    """No test may reach Supabase, whatever settings this computer has."""
    connect = socket.socket.connect

    def guarded(self: socket.socket, address: Any) -> None:
        if isinstance(address, tuple) and address[0] not in LOCAL_HOSTS:
            raise AssertionError(f"A test tried to connect to {address[0]}.")
        connect(self, address)

    def no_postgres(*_args: Any, **_kwargs: Any) -> None:
        raise AssertionError("A test tried to connect to Postgres.")

    monkeypatch.setattr(socket.socket, "connect", guarded)
    # Postgres's own library makes its connections, so the guard above doesn't see them.
    monkeypatch.setattr(psycopg, "connect", no_postgres)


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path}"


def make_settings(db_path: Path) -> Settings:
    return Settings(database_url=sqlite_url(db_path), supabase_url=SUPABASE_URL)


def public_keys(key: ec.EllipticCurvePrivateKey, key_id: str = KEY_ID) -> dict[str, Any]:
    """The reply Supabase gives when asked for its signing keys."""
    details = json.loads(ECAlgorithm.to_jwk(key.public_key()))
    return {"keys": [{**details, "kid": key_id, "alg": "ES256", "use": "sig"}]}


def token_for(person: Person, **changes: Any) -> str:
    """A token as Supabase Auth makes them. `changes` replaces claims, and None leaves one out."""
    claims = {
        "iss": f"{SUPABASE_URL}/auth/v1",
        "aud": "authenticated",
        "sub": person.id,
        "email": person.email,
        "exp": int(time.time()) + 3600,
        **changes,
    }
    present = {name: value for name, value in claims.items() if value is not None}
    return jwt.encode(present, SIGNING_KEY, algorithm="ES256", headers={"kid": KEY_ID})


@pytest.fixture(autouse=True)
def supabase_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(auth, "fetch_keys", lambda _issuer: public_keys(SIGNING_KEY))


def signed_in(app: FastAPI, person: Person = JANE, **options: Any) -> TestClient:
    headers = {"Authorization": f"Bearer {token_for(person)}"}
    return TestClient(app, base_url="http://127.0.0.1:8765", headers=headers, **options)


@pytest.fixture(scope="session")
def migrated_db(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """An empty, up-to-date database to copy, which is quicker than migrating one for each test."""
    path = tmp_path_factory.mktemp("migrated") / "template.db"
    engine = make_engine(sqlite_url(path))
    with migration_conn(engine) as conn:
        migrate(conn)
    engine.dispose()
    return path


@pytest.fixture
def db_path(tmp_path: Path, migrated_db: Path) -> Path:
    return Path(shutil.copyfile(migrated_db, tmp_path / "test.db"))


@pytest.fixture
def app(db_path: Path) -> FastAPI:
    return create_app(make_settings(db_path), seed_if_new=False)


@pytest.fixture
def engine(app: FastAPI) -> Engine:
    return app.state.engine


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with signed_in(app) as test_client:
        yield test_client
    app.state.engine.dispose()


@pytest.fixture
def api(client: TestClient) -> Api:
    return Api(client, TODAY)


@pytest.fixture
def sams_api(app: FastAPI, client: TestClient) -> Api:
    """The same app, used by a second person."""
    return Api(signed_in(app, SAM), TODAY)
