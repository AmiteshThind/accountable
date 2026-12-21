"""Local security middleware (X2, X3, X4, X7, X8).

- Refuses a Host header other than localhost or 127.0.0.1 (blocks DNS rebinding).
- Refuses writes whose body isn't JSON, so other websites can't send "simple" requests.
- Refuses request bodies over 1 MB.
- Adds the security headers to every reply, including errors.
- Turns any unexpected error into a plain 500 reply with no internals.
"""

import json
import logging
from collections.abc import Awaitable, Callable, MutableMapping
from typing import Any

from backend.core.config import LOCAL_HOSTS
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
    "img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)

SECURITY_HEADERS = [
    (b"content-security-policy", CSP.encode()),
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
    (b"x-frame-options", b"DENY"),
    (b"cache-control", b"no-store"),
]


def host_is_local(host_header: str) -> bool:
    host = host_header.strip().lower()
    if host.startswith("["):  # IPv6 literal, which we never listen on
        return False
    name = host.rsplit(":", 1)[0] if ":" in host else host
    if ":" in host:
        port = host.rsplit(":", 1)[1]
        if port and not port.isdigit():
            return False
    return name in LOCAL_HOSTS


def _is_json(content_type: str) -> bool:
    main = content_type.split(";", 1)[0].strip().lower()
    return main == "application/json"


class SecurityMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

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
                extra = [(k, v) for k, v in SECURITY_HEADERS if k not in existing]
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

        if not host_is_local(headers.get("host", "")):
            await reply(400, "This address isn't allowed. Open Accountable at http://127.0.0.1.")
            return

        method = scope.get("method", "GET").upper()
        length_header = headers.get("content-length")
        if length_header is not None:
            try:
                if int(length_header) > MAX_BODY_BYTES:
                    await reply(413, "That request is too large. The limit is 1 MB.")
                    return
            except ValueError:
                await reply(400, "The request has an invalid length.")
                return

        has_body = (length_header not in (None, "0")) or "transfer-encoding" in headers
        needs_json = method in WRITE_METHODS and (method != "DELETE" or has_body)
        if needs_json and not _is_json(headers.get("content-type", "")):
            await reply(415, "Send the data as JSON (Content-Type: application/json).")
            return

        # Read the whole body up front, so we can stop at 1 MB even when no length was sent.
        body_parts: list[bytes] = []
        size = 0
        if method in WRITE_METHODS:
            more = True
            while more:
                message = await receive()
                if message["type"] == "http.disconnect":
                    return
                chunk = message.get("body", b"")
                size += len(chunk)
                if size > MAX_BODY_BYTES:
                    await reply(413, "That request is too large. The limit is 1 MB.")
                    return
                body_parts.append(chunk)
                more = message.get("more_body", False)
            body = b"".join(body_parts)
            sent = False

            async def replay() -> Message:
                nonlocal sent
                if not sent:
                    sent = True
                    return {"type": "http.request", "body": body, "more_body": False}
                return await receive()

            inner_receive: Receive = replay
        else:
            inner_receive = receive

        try:
            await self.app(scope, inner_receive, send_with_headers)
        except Exception:
            log.exception("Unexpected error")
            if not started:
                await reply(
                    500,
                    SERVER_ERROR,
                )
