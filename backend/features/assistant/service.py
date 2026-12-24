"""Answers one message: the model looks things up until it has an answer or proposes a change.

Nothing here can write. Lookups and previews run on connections the database keeps read-only, each
short, so none is held while waiting for the model (X18).
"""

import json
from datetime import date
from typing import Any

from pydantic import ValidationError
from sqlalchemy import Engine
from sqlalchemy.exc import DataError
from starlette.exceptions import HTTPException

from backend.core.clock import utc_now
from backend.core.config import Settings
from backend.core.db import read_only_conn
from backend.core.errors import Invalid, validation_message
from backend.features.assistant.lookups import LOOKUPS, Clock, clock, records_in
from backend.features.assistant.models import CHANGES, MAX_ANSWER, MAX_LINKS, ChatMessage, Conversation
from backend.features.assistant.openrouter import Model
from backend.features.assistant.prompt import TOOLS, system_message
from backend.features.assistant.proposals import propose

ONE_AT_A_TIME = (
    "Nothing was proposed. Only one change can be proposed at a time. Say so, and ask which to start with."
)


class Refused(Exception):
    """Something the model asked for can't be done. The message goes back to the model."""


def preview(engine: Engine, tool: str, arguments: dict[str, Any], today: date) -> dict[str, Any]:
    """The change as it would be now, so the browser can tell if the record has moved on (C13)."""
    try:
        with read_only_conn(engine) as conn:
            return propose(conn, tool, arguments, today)
    except ValidationError as error:
        raise Invalid(validation_message(error.errors())) from None
    except (DataError, OverflowError):
        raise Invalid("The request has a value that can't be used.") from None


def _look_up(engine: Engine, name: str, arguments: dict[str, Any], at: Clock) -> dict[str, Any]:
    if name not in LOOKUPS:
        raise Refused("There's no tool with that name.")
    model, run, _description = LOOKUPS[name]
    given = {key: value for key, value in arguments.items() if value is not None and value != ""}
    try:
        args = model.model_validate(given)
        with read_only_conn(engine) as conn:
            return run(conn, args, at)
    except ValidationError as error:
        raise Refused(validation_message(error.errors())) from None
    except HTTPException as error:
        raise Refused(str(error.detail)) from None
    except (DataError, OverflowError):
        raise Refused("The request has a value that can't be used.") from None


def _arguments(call: dict[str, Any]) -> dict[str, Any]:
    given = call["arguments"] or {}
    if isinstance(given, str):
        try:
            given = json.loads(given)
        except ValueError:
            raise Refused("The arguments aren't valid JSON.") from None
    if not isinstance(given, dict):
        raise Refused("The arguments must be a JSON object.")
    return given


def _history(message: ChatMessage) -> dict[str, Any]:
    text = message.text
    if message.records:
        records = [record.model_dump() for record in message.records]
        text += f"\n\n(Records linked, as data: {json.dumps(records, ensure_ascii=False)})"
    return {"role": message.role, "content": text}


def _as_sent(reply: dict[str, Any]) -> dict[str, Any]:
    calls = [
        {
            "id": call["id"],
            "type": "function",
            "function": {
                "name": call["name"],
                "arguments": call["arguments"]
                if isinstance(call["arguments"], str)
                else json.dumps(call["arguments"] or {}),
            },
        }
        for call in reply["calls"]
    ]
    sent = {"role": "assistant", "content": reply["text"], "tool_calls": calls}
    return {**sent, "reasoning_details": reply["thinking"]} if reply["thinking"] else sent


def _links(text: str, found: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The looked-up records the answer names, or all of them if there are only a few (C7)."""
    unique = list({(record["kind"], record["id"]): record for record in found}.values())
    answer = text.casefold()
    named = [record for record in unique if record["name"].casefold() in answer]
    named.sort(key=lambda record: answer.index(record["name"].casefold()))
    if named:
        return named[:MAX_LINKS]
    return unique if len(unique) <= MAX_LINKS else []


def answer(settings: Settings, engine: Engine, conversation: Conversation, today: date) -> dict[str, Any]:
    model = Model(settings)
    at = clock(today, conversation.now, utc_now())
    messages = [system_message(at), *(_history(message) for message in conversation.messages)]
    found: list[dict[str, Any]] = []
    while True:  # Model stops it after 6 requests or 60 seconds (C22)
        reply = model.ask(messages, TOOLS)
        if not reply["calls"]:
            text = reply["text"][:MAX_ANSWER]
            return {"text": text, "records": _links(text, found), "change": None}
        messages.append(_as_sent(reply))
        several = sum(call["name"] in CHANGES for call in reply["calls"]) > 1
        for call in reply["calls"]:
            try:
                arguments = _arguments(call)
                if call["name"] not in CHANGES:
                    result = _look_up(engine, call["name"], arguments, at)
                    found += records_in(result)
                    content = json.dumps({"data_from_records": result}, ensure_ascii=False)
                elif several:
                    raise Refused(ONE_AT_A_TIME)
                else:
                    change = preview(engine, call["name"], arguments, today)
                    return {"text": None, "records": [], "change": change}
            except Refused as refusal:
                content = json.dumps({"problem": str(refusal)})
            except HTTPException as error:
                content = json.dumps({"problem": str(error.detail)})
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
