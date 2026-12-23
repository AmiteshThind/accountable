"""Who is let in, and who isn't (A1, X13)."""

import hmac
import json
import time
from collections.abc import Callable
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.utils import base64url_encode

from backend.core import auth
from backend.core.auth import InvalidToken, TokenChecker
from backend.tests.conftest import JANE, KEY_ID, SIGNING_KEY, SUPABASE_URL, Api, public_keys, token_for

CLAIMS = jwt.decode(token_for(JANE), options={"verify_signature": False})


def signed_with_public_key_as_a_secret() -> str:
    """The classic forgery: HMAC keyed with the public key, which anyone can read."""
    secret = SIGNING_KEY.public_key().public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    # By hand, because PyJWT refuses to sign with a public key.
    header = base64url_encode(json.dumps({"alg": "HS256", "kid": KEY_ID}).encode())
    content = header + b"." + base64url_encode(json.dumps(CLAIMS).encode())
    signature = base64url_encode(hmac.digest(secret, content, "sha256"))
    return (content + b"." + signature).decode()


BAD_TOKENS: dict[str, Callable[[], str]] = {
    "empty": lambda: "",
    "malformed": lambda: "not.a.token",
    "expired": lambda: token_for(JANE, exp=int(time.time()) - 60),
    "never expires": lambda: token_for(JANE, exp=None),
    "another project": lambda: token_for(JANE, iss="https://other.supabase.co/auth/v1"),
    "another audience": lambda: token_for(JANE, aud="anon"),
    "nobody": lambda: token_for(JANE, sub=None),
    "no email": lambda: token_for(JANE, email=None),
    "anonymous": lambda: token_for(JANE, is_anonymous=True),
    "unsigned": lambda: jwt.encode(CLAIMS, "", algorithm="none", headers={"kid": KEY_ID}),
    "public key as a secret": signed_with_public_key_as_a_secret,
    "another key": lambda: jwt.encode(
        CLAIMS, ec.generate_private_key(ec.SECP256R1()), algorithm="ES256", headers={"kid": KEY_ID}
    ),
    "unknown key ID": lambda: jwt.encode(CLAIMS, SIGNING_KEY, algorithm="ES256", headers={"kid": "other"}),
    "no key ID": lambda: jwt.encode(CLAIMS, SIGNING_KEY, algorithm="ES256"),
    "changed after signing": lambda: token_for(JANE)[:-6] + "AAAAAA",
}


@pytest.fixture
def stranger(app: FastAPI) -> TestClient:
    return TestClient(app, base_url="http://127.0.0.1:8765")


def every_route(app: FastAPI) -> list[tuple[str, str]]:
    return [
        (method.upper(), path.replace("{", "").replace("}", ""))
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    ]


def test_every_route_refuses_a_stranger(app: FastAPI, stranger: TestClient) -> None:
    routes = every_route(app)
    assert ("GET", "/api/deals") in routes
    assert ("PATCH", "/api/contacts/contact_id") in routes
    open_routes = [
        (method, path) for method, path in routes if stranger.request(method, path).status_code != 401
    ]
    assert open_routes == [("GET", "/api/health")]
    assert stranger.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/api", "/api/", "/api/nowhere", "/api/health/", "/api/health/x"])
def test_other_api_addresses_refuse_a_stranger_too(stranger: TestClient, path: str) -> None:
    assert stranger.get(path, follow_redirects=False).status_code == 401


@pytest.mark.parametrize("name", BAD_TOKENS)
def test_bad_tokens_are_refused(stranger: TestClient, name: str) -> None:
    response = stranger.get("/api/deals", headers={"Authorization": f"Bearer {BAD_TOKENS[name]()}"})
    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to continue."}
    assert response.headers["x-content-type-options"] == "nosniff"


def test_only_bearer_tokens_count(stranger: TestClient) -> None:
    token = token_for(JANE)
    for headers in (
        {"Authorization": token},
        {"Authorization": f"Basic {token}"},
        {"Cookie": f"token={token}"},
    ):
        assert stranger.get("/api/deals", headers=headers).status_code == 401
    assert stranger.get("/api/deals", params={"access_token": token}).status_code == 401


def test_a_stranger_is_refused_before_what_they_sent_is_read(stranger: TestClient) -> None:
    huge = b"x" * (2 * 1024 * 1024)
    assert stranger.post("/api/organizations", content=huge).status_code == 401


def test_me(api: Api) -> None:
    assert api.get("/api/me").json() == {
        "name": "Jane Smith",
        "initials": "JS",
        "email": "jane.smith@example.com",
    }


def unavailable(_issuer: str) -> dict[str, Any]:
    raise jwt.PyJWKClientConnectionError("unreachable")


@pytest.mark.parametrize("fetch", [unavailable, lambda _issuer: {"keys": []}, lambda _issuer: {}])
def test_nobody_is_let_in_or_signed_out_when_keys_cant_be_fetched(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, fetch: Callable[[str], dict[str, Any]]
) -> None:
    monkeypatch.setattr(auth, "fetch_keys", fetch)
    response = client.get("/api/deals")
    assert response.status_code == 503
    assert "Try again" in response.json()["detail"]


class Clock:
    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.now = 1000.0
        self.fetches = 0
        self.keys = public_keys(SIGNING_KEY)
        monkeypatch.setattr(auth.time, "monotonic", lambda: self.now)
        monkeypatch.setattr(auth, "fetch_keys", self._fetch)

    def _fetch(self, _issuer: str) -> dict[str, Any]:
        self.fetches += 1
        return self.keys


def test_made_up_key_ids_dont_flood_supabase(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = Clock(monkeypatch)
    checker = TokenChecker(SUPABASE_URL)
    for _ in range(50):
        with pytest.raises(InvalidToken):
            checker.check(BAD_TOKENS["unknown key ID"]())
    assert clock.fetches == 1


def test_new_keys_are_found_and_withdrawn_ones_stop_working(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = Clock(monkeypatch)
    checker = TokenChecker(SUPABASE_URL)
    assert checker.check(token_for(JANE)) == JANE

    new_key = ec.generate_private_key(ec.SECP256R1())
    clock.keys = public_keys(new_key, "new-key")
    clock.now += auth.RETRY_SECONDS + 1
    new_token = jwt.encode(CLAIMS, new_key, algorithm="ES256", headers={"kid": "new-key"})
    assert checker.check(new_token) == JANE
    with pytest.raises(InvalidToken):
        checker.check(token_for(JANE))


def test_keys_are_fetched_again_after_ten_minutes(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = Clock(monkeypatch)
    checker = TokenChecker(SUPABASE_URL)
    checker.check(token_for(JANE))
    clock.now += auth.KEYS_LAST_SECONDS - 1
    checker.check(token_for(JANE))
    assert clock.fetches == 1
    clock.now += 2
    checker.check(token_for(JANE))
    assert clock.fetches == 2
