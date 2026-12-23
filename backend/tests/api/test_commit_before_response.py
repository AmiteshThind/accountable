"""G2: a write is saved before its reply is sent, so a read straight after it sees the change."""

import json
import sqlite3
from pathlib import Path
from typing import Any

import anyio
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.tests.conftest import JANE, token_for


def _visible_elsewhere(db_path: Path, name: str) -> bool:
    with sqlite3.connect(db_path) as other:
        return other.execute("SELECT COUNT(*) FROM organizations WHERE name = ?", (name,)).fetchone()[0] == 1


def test_a_write_is_committed_before_the_reply_starts(
    app: FastAPI, client: TestClient, db_path: Path
) -> None:
    # TestClient waits for the whole request, so this drives the app directly and checks the
    # database from another connection at the moment the reply starts, as the browser's next read would.
    name = "Committed Before Reply Ltd"
    body = json.dumps({"name": name}).encode()
    seen_at_reply: list[bool] = []
    scope: dict[str, Any] = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/organizations",
        "raw_path": b"/api/organizations",
        "query_string": b"",
        "root_path": "",
        "headers": [
            (b"host", b"127.0.0.1:8765"),
            (b"content-type", b"application/json"),
            (b"authorization", f"Bearer {token_for(JANE)}".encode()),
        ],
        "client": ("127.0.0.1", 50000),
        "server": ("127.0.0.1", 8765),
    }

    async def receive() -> dict[str, Any]:
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message: dict[str, Any]) -> None:
        if message["type"] == "http.response.start":
            assert message["status"] == 201
            seen_at_reply.append(_visible_elsewhere(db_path, name))

    anyio.run(app, scope, receive, send)
    assert seen_at_reply == [True]
