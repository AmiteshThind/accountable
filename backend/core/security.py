"""Security middleware (A1, X2, X3, X4, X7, X8, X13).

- Refuses a Host header other than localhost, 127.0.0.1 or the app's own name (blocks DNS rebinding).
- Refuses API requests from anyone who isn't signed in, before reading what they sent.
- Refuses writes whose body isn't JSON, so other websites can't send "simple" requests.
- Refuses request bodies over 1 MB.
- Adds the security headers to every reply, including errors.
- Turns any unexpected error into a plain 500 reply with no internals.
"""

import json
import logging
from collections.abc import Awaitable, Callable, MutableMapping
from typing import Any
from urllib.parse import urlsplit

from anyio import to_thread

from backend.core.auth import InvalidToken, KeysUnavailable, TokenChecker
from backend.core.config import LOCAL_HOSTS, Settings
from backend.core.errors import SERVER_ERROR

log = logging.getLogger("accountable")

Scope = MutableMapping[str, Any]
Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]
ASGIApp = Callable[[Scope, Receive, Send], Awaitable[None]]

MAX_BODY_BYTES = 1024 * 1024
WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; font-src 'self' data:; connect-src 'self' {supabase}; object-src 'none'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)

SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
    (b"x-frame-options", b"DENY"),
    (b"cache-control", b"no-store"),
]


def host_is_allowed(host_header: str, public_host: str | None = None) -> bool:
    host = host_header.strip().lower()
    if host.startswith("["):  # IPv6 literal, which we never listen on
        return False
    name = host.rsplit(":", 1)[0] if ":" in host else host
    if ":" in host:
        port = host.rsplit(":", 1)[1]
        if port and not port.isdigit():
            return False
    return name in LOCAL_HOSTS or name == public_host


def _is_json(content_type: str) -> bool:
    main = content_type.split(";", 1)[0].strip().lower()
    return main == "application/json"


TOO_LARGE = (413, "That request is too large. The limit is 1 MB.")


def _rejection(method: str, headers: dict[str, str]) -> tuple[int, str] | None:
    """Why a signed-in request is refused before its body is read, or None if it may go on."""
    length_header = headers.get("content-length")
    if length_header is not None:
        try:
            if int(length_header) > MAX_BODY_BYTES:
                return TOO_LARGE
        except ValueError:
            return 400, "The request has an invalid length."
    has_body = (length_header not in (None, "0")) or "transfer-encoding" in headers
    needs_json = method in WRITE_METHODS and (method != "DELETE" or has_body)
    if needs_json and not _is_json(headers.get("content-type", "")):
        return 415, "Send the data as JSON (Content-Type: application/json)."
    return None


def _needs_sign_in(path: str) -> bool:
    """Everything under /api, so a new route is protected without anyone remembering to do it (A1)."""
    return path.startswith("/api") and path != "/api/health"


class _Disconnected(Exception):
    pass


class _TooLarge(Exception):
    pass


async def _read_body(receive: Receive) -> bytes:
    """Reads the whole body up front, so we can stop at 1 MB even when no length was sent."""
    body_parts: list[bytes] = []
    size = 0
    more = True
    while more:
        message = await receive()
        if message["type"] == "http.disconnect":
            raise _Disconnected
        chunk = message.get("body", b"")
        size += len(chunk)
        if size > MAX_BODY_BYTES:
            raise _TooLarge
        body_parts.append(chunk)
        more = message.get("more_body", False)
    return b"".join(body_parts)


def _replaying(body: bytes, receive: Receive) -> Receive:
    """A receive that hands the app the body already read, then defers to the real one."""
    sent = False

    async def replay() -> Message:
        nonlocal sent
        if not sent:
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}
        return await receive()

    return replay


class SecurityMiddleware:
    def __init__(self, app: ASGIApp, settings: Settings) -> None:
        self.app = app
        self.tokens = TokenChecker(settings.supabase_url)
        self.public_host = settings.public_host
        supabase = urlsplit(settings.supabase_url)
        csp = CSP.format(supabase=f"{supabase.scheme}://{supabase.netloc}")
        self.headers = [(b"content-security-policy", csp.encode()), *SECURITY_HEADERS]

    async def _sign_in_problem(self, scope: Scope, headers: dict[str, str]) -> tuple[int, str] | None:
        """Notes who is asking on the request, or says why they're refused."""
        scheme, _, token = headers.get("authorization", "").partition(" ")
        if scheme.lower() != "bearer":
            return 401, "Sign in to continue."
        try:
            # In a thread, because it may have to fetch Supabase's keys.
            person = await to_thread.run_sync(self.tokens.check, token.strip())
        except InvalidToken:
            return 401, "Sign in to continue."
        except KeysUnavailable:
            log.warning("Couldn't fetch Supabase's signing keys")
            return 503, "Couldn't check your sign-in. Try again in a moment."
        scope.setdefault("state", {})["person"] = person
        return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        started = False

        async def send_with_headers(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                existing = {k.lower() for k, _ in message.get("headers", [])}
                extra = [(k, v) for k, v in self.headers if k not in existing]
                message["headers"] = list(message.get("headers", [])) + extra
            await send(message)

        async def reply(status: int, detail: str) -> None:
            body = json.dumps({"detail": detail}).encode()
            await send_with_headers(
                {
                    "type": "http.response.start",
                    "status": status,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"content-length", str(len(body)).encode()),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": body})

        method = scope.get("method", "GET").upper()
        rejection: tuple[int, str] | None = None
        if not host_is_allowed(headers.get("host", ""), self.public_host):
            rejection = 400, "This address isn't allowed. Open Accountable at its usual address."
        elif _needs_sign_in(scope["path"]):
            rejection = await self._sign_in_problem(scope, headers)
        rejection = rejection or _rejection(method, headers)
        if rejection is not None:
            await reply(*rejection)
            return

        inner_receive = receive
        if method in WRITE_METHODS:
            try:
                inner_receive = _replaying(await _read_body(receive), receive)
            except _Disconnected:
                return
            except _TooLarge:
                await reply(*TOO_LARGE)
                return

        try:
            await self.app(scope, inner_receive, send_with_headers)
        except Exception:
            log.exception("Unexpected error")
            if not started:
                await reply(
                    500,
                    SERVER_ERROR,
                )
