"""Works out who is asking from the token Supabase Auth gave them (X13)."""

import threading
import time
from dataclasses import dataclass
from typing import Any

import jwt
from jwt import PyJWK, PyJWKClient, PyJWKSet

# Only public-key signatures. With a shared-secret one, the public key itself could sign a forgery.
ALGORITHMS = ["ES256", "RS256"]
# Supabase asks for its keys not to be kept longer, so that a withdrawn one stops working.
KEYS_LAST_SECONDS = 600
# A made-up key ID makes us look for new keys, so limit how often a stranger can cause that.
RETRY_SECONDS = 30


class InvalidToken(Exception):
    pass


class KeysUnavailable(Exception):
    """Supabase can't be reached, so nobody can be checked. That isn't the same as a bad token."""


@dataclass(frozen=True)
class Person:
    id: str
    email: str


def fetch_keys(issuer: str) -> dict[str, Any]:
    return PyJWKClient(f"{issuer}/.well-known/jwks.json", timeout=5).fetch_data()


class TokenChecker:
    def __init__(self, supabase_url: str) -> None:
        self._issuer = f"{supabase_url}/auth/v1"
        self._keys: dict[str | None, PyJWK] = {}
        self._fetched_at: float | None = None
        self._lock = threading.Lock()

    def check(self, token: str) -> Person:
        try:
            key = self._key(jwt.get_unverified_header(token).get("kid"))
            claims = jwt.decode(
                token,
                key.key,
                algorithms=ALGORITHMS,
                audience="authenticated",
                issuer=self._issuer,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        except (jwt.PyJWTError, TypeError, ValueError) as error:
            raise InvalidToken from error
        email = claims.get("email")
        if not email or not isinstance(email, str) or claims.get("is_anonymous"):
            raise InvalidToken
        return Person(id=claims["sub"], email=email)

    def _key(self, key_id: str | None) -> PyJWK:
        with self._lock:
            age = None if self._fetched_at is None else time.monotonic() - self._fetched_at
            unknown = key_id not in self._keys
            if age is None or age > KEYS_LAST_SECONDS or (unknown and age > RETRY_SECONDS):
                self._fetch()
            if key_id not in self._keys:
                raise InvalidToken
            return self._keys[key_id]

    def _fetch(self) -> None:
        try:
            found = PyJWKSet.from_dict(fetch_keys(self._issuer)).keys
        except (jwt.PyJWTError, OSError, ValueError) as error:
            raise KeysUnavailable from error
        self._keys = {key.key_id: key for key in found}
        self._fetched_at = time.monotonic()
