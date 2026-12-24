"""Talks to the AI model through OpenRouter, and turns its failures into plain words (C21)."""

import asyncio
import json
import logging
import time
from typing import Any

import httpx

from backend.core.config import Settings

log = logging.getLogger("accountable")

MAX_REQUESTS = 6
MAX_SECONDS = 60
MAX_REPLY_BYTES = 1024 * 1024
# Free models are often busy for a moment, so it waits a little longer each time.
RETRY_AFTER_SECONDS = (2, 5)

NOT_SET_UP = "The assistant isn't set up. Tell the person who runs Accountable to check its OpenRouter key."
LIMIT_REACHED = "The assistant has reached its limit for now. Try again later."
NO_MODEL = "No AI model is available right now. Try again later."
FAILED = "The assistant couldn't answer. Try again in a moment."
TOO_LONG = "That took too long, so the assistant stopped. Try a simpler question."


class AssistantProblem(Exception):
    """The message is fit to show to the person."""

    def __init__(self, message: str, retry: bool = False) -> None:
        super().__init__(message)
        self.message = message
        self.retry = retry


def new_client() -> httpx.AsyncClient:
    # Only a backstop, for each read. `Model` holds the whole request to its deadline.
    return httpx.AsyncClient(timeout=MAX_SECONDS)


class Model:
    """One question's worth of requests, held to the limits in C22."""

    def __init__(self, settings: Settings) -> None:
        if not settings.openrouter_key:
            raise AssistantProblem(NOT_SET_UP)
        self._settings = settings
        self._deadline = time.monotonic() + MAX_SECONDS
        self._requests = 0

    def ask(self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict[str, Any]:
        """The model's next message."""
        for wait in RETRY_AFTER_SECONDS:
            try:
                return self._ask_logged(messages, tools)
            except AssistantProblem as problem:
                if not problem.retry or time.monotonic() + wait >= self._deadline:
                    raise
            time.sleep(wait)
        return self._ask_logged(messages, tools)

    def _ask_logged(self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict[str, Any]:
        """Logs how each request went, and never what was in it (X17)."""
        started = time.monotonic()
        outcome = "answered"
        try:
            return self._ask_once(messages, tools)
        except AssistantProblem as problem:
            outcome = problem.message
            raise
        finally:
            log.warning(
                "Assistant request %d, %.1fs: %s", self._requests, time.monotonic() - started, outcome
            )

    def _ask_once(self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]) -> dict[str, Any]:
        if self._requests >= MAX_REQUESTS or time.monotonic() >= self._deadline:
            raise AssistantProblem(TOO_LONG)
        self._requests += 1
        body = {
            "model": self._settings.openrouter_model,
            "messages": messages,
            "tools": tools,
            # Only companies that don't collect what they're sent, and models that can use tools (X17).
            "provider": {"data_collection": "deny", "require_parameters": True},
        }
        status, data = self._send(body)
        error = data.get("error")
        if status != 200 or error:
            raise _problem(status, error if isinstance(error, dict) else {})
        return _message(data)

    def _send(self, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        try:
            status, content = asyncio.run(self._fetch(body))
        except TimeoutError:
            raise AssistantProblem(TOO_LONG) from None
        except httpx.HTTPError:
            raise AssistantProblem(FAILED, retry=True) from None
        try:
            data = json.loads(content)
        except ValueError:
            data = {}
        return status, data if isinstance(data, dict) else {}

    async def _fetch(self, body: dict[str, Any]) -> tuple[int, bytes]:
        url = f"{self._settings.openrouter_url.rstrip('/')}/chat/completions"
        headers = {"Authorization": f"Bearer {self._settings.openrouter_key}"}
        content = bytearray()
        async with (
            asyncio.timeout(self._deadline - time.monotonic()),
            new_client() as client,
            client.stream("POST", url, headers=headers, json=body) as reply,
        ):
            async for piece in reply.aiter_bytes():
                content += piece
                if len(content) > MAX_REPLY_BYTES:
                    raise AssistantProblem(FAILED)
        return reply.status_code, bytes(content)


def _problem(status: int, error: dict[str, Any]) -> AssistantProblem:
    # A reply can be 200 and still hold an error.
    code = error.get("code") if status == 200 else status
    log.warning("OpenRouter refused a request: %s", code if isinstance(code, int) else "no code")
    if code in (401, 403):
        return AssistantProblem(NOT_SET_UP)
    if code == 402:
        return AssistantProblem(LIMIT_REACHED)
    if code == 429:
        details = error.get("metadata")
        # One busy company is worth another try. Our own limit isn't.
        if isinstance(details, dict) and details.get("provider_name"):
            return AssistantProblem(NO_MODEL, retry=True)
        return AssistantProblem(LIMIT_REACHED)
    if code == 404:
        return AssistantProblem(NO_MODEL)
    if code == 503:
        return AssistantProblem(NO_MODEL, retry=True)
    return AssistantProblem(FAILED, retry=True)


def _message(data: dict[str, Any]) -> dict[str, Any]:
    try:
        message = data["choices"][0]["message"]
        text = message.get("content") or ""
        calls = [_call(call) for call in message.get("tool_calls") or []]
    except (KeyError, IndexError, TypeError, AttributeError):
        raise AssistantProblem(FAILED, retry=True) from None
    if not isinstance(text, str) or not (text.strip() or calls):
        raise AssistantProblem(FAILED, retry=True)
    # Handed back with the tool's result, so it carries on from its earlier thinking.
    thinking = message.get("reasoning_details")
    return {"text": text.strip(), "calls": calls, "thinking": thinking if isinstance(thinking, list) else []}


def _call(call: dict[str, Any]) -> dict[str, Any]:
    function = call["function"]
    return {"id": str(call["id"]), "name": str(function["name"]), "arguments": function.get("arguments")}
