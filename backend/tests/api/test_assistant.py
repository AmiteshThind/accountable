"""The assistant with a scripted model: what it looks up, proposes, sends out and says when it fails."""

import asyncio
import json
import logging
import time
from collections.abc import AsyncIterator, Callable, Iterator
from dataclasses import replace
from typing import Any

import httpx
import pytest
from fastapi import FastAPI
from sqlalchemy import Engine, insert
from sqlalchemy.exc import OperationalError

from backend.core.clock import utc_now
from backend.core.db import read_only_conn
from backend.core.schema import organizations
from backend.features.assistant import openrouter
from backend.tests.conftest import Api

KEY = "sk-or-secret"


def text(content: str) -> dict[str, Any]:
    return {"choices": [{"message": {"content": content}}]}


def calls(*wanted: tuple[str, dict[str, Any]]) -> dict[str, Any]:
    tool_calls = [
        {"id": f"call-{i}", "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}
        for i, (name, args) in enumerate(wanted)
    ]
    return {"choices": [{"message": {"content": None, "tool_calls": tool_calls}}]}


def refusal(status: int, **metadata: Any) -> httpx.Response:
    return httpx.Response(status, json={"error": {"code": status, "message": "x", "metadata": metadata}})


class ScriptedModel:
    """Gives the next scripted reply to each request, and keeps what it was sent."""

    def __init__(self) -> None:
        self.replies: list[Any] = []
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        reply = self.replies.pop(0) if len(self.replies) > 1 else self.replies[0]
        if isinstance(reply, Exception):
            raise reply
        return reply if isinstance(reply, httpx.Response) else httpx.Response(200, json=reply)

    def sent(self, index: int = -1) -> dict[str, Any]:
        return json.loads(self.requests[index].content)

    def told(self) -> Any:
        """What the model was last told by a tool."""
        return json.loads(self.sent()["messages"][-1]["content"])


@pytest.fixture
def model(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> Iterator[ScriptedModel]:
    scripted = ScriptedModel()
    app.state.settings = replace(app.state.settings, openrouter_key=KEY)
    monkeypatch.setattr(openrouter, "RETRY_AFTER_SECONDS", (0, 0))
    monkeypatch.setattr(
        openrouter, "new_client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(scripted))
    )
    yield scripted


def ask(api: Api, question: str = "Hello", **changes: Any) -> httpx.Response:
    body = {"messages": [{"role": "user", "text": question}], "now": "2026-12-21T10:15:00", **changes}
    return api.post("/api/assistant", json=body)


def look_up(api: Api, model: ScriptedModel, tool: str, **args: Any) -> dict[str, Any]:
    model.replies = [calls((tool, args)), text("Done looking")]
    assert ask(api).status_code == 200
    return model.told()["data_from_records"]


def propose(api: Api, model: ScriptedModel, tool: str, **args: Any) -> dict[str, Any]:
    model.replies = [calls((tool, args)), text("Couldn't propose it")]
    response = ask(api)
    assert response.status_code == 200, response.text
    change = response.json()["change"]
    assert change, model.told()
    return change


def problem(api: Api, model: ScriptedModel, tool: str, **args: Any) -> str:
    model.replies = [calls((tool, args)), text("Sorry")]
    reply = ask(api).json()
    assert reply["change"] is None
    return model.told()["problem"]


def fields(change: dict[str, Any]) -> dict[str, tuple[Any, Any]]:
    return {field["label"]: (field["before"], field["after"]) for field in change["fields"]}


def confirm(api: Api, change: dict[str, Any]) -> dict[str, Any]:
    """What the browser does when Confirm is pressed."""
    request = change["request"]
    send: Callable[..., Any] = api.post if request["method"] == "POST" else api.patch
    body = dict(request["body"])
    if "occurred_at" in body:
        body["occurred_at"] = (body["occurred_at"] or "2026-12-21T10:15:00") + "Z"
    response = send(f"/api{request['path']}", json=body)
    assert response.status_code in (200, 201), response.text
    return response.json()


# Answering


def test_an_answer_links_to_the_records_it_names(api: Api, model: ScriptedModel) -> None:
    org = api.org(name="Northwind")
    api.deal(name="Renewal", organization_id=org["id"])
    named = api.deal(name="Expansion", organization_id=org["id"])
    model.replies = [calls(("find_deals", {})), text("Expansion is the one closing.")]
    reply = ask(api).json()
    assert reply["text"] == "Expansion is the one closing."
    assert reply["records"] == [{"kind": "deal", "id": named["id"], "name": "Expansion"}]


def test_no_more_than_five_links(api: Api, model: ScriptedModel) -> None:
    names = [api.org(name=f"Company {letter}")["name"] for letter in "ABCDEFG"]
    model.replies = [calls(("find_organizations", {})), text(", ".join(names))]
    assert len(ask(api).json()["records"]) == 5


def test_deals_can_be_narrowed_and_totals_are_worked_out(api: Api, model: ScriptedModel) -> None:
    acme, other = api.org(name="Acme"), api.org(name="Other")
    pat = api.contact(name="Pat Doe", organization_id=acme["id"])
    api.deal(
        name="Soon", organization_id=acme["id"], contact_id=pat["id"], value=1000, close_date="2026-12-31"
    )
    api.deal(name="Late", organization_id=acme["id"], stage="proposal", value=500, close_date="2026-12-01")
    api.deal(name="Won", organization_id=other["id"], stage="won", value=9000)
    api.deal(name="Someday", organization_id=other["id"], value=10)

    def names(**args: Any) -> list[str]:
        return sorted(deal["name"] for deal in look_up(api, model, "find_deals", **args)["deals"])

    assert names(search="ACME") == ["Late", "Soon"]
    assert names(search="pat") == ["Soon"]
    assert names(contact_id=pat["id"]) == ["Soon"]
    assert names(organization_id=other["id"], open_only=True) == ["Someday"]
    assert names(stage="won") == ["Won"]
    assert names(late_only=True) == ["Late"]
    assert names(closing_from="2026-12-21", closing_to="2026-12-31") == ["Soon", "Won"]
    # Models often send null for what they don't mean to set.
    assert names(search="late", stage=None, closing_from="") == ["Late"]

    found = look_up(api, model, "find_deals", sort="value")
    assert [deal["name"] for deal in found["deals"]] == ["Won", "Soon", "Late", "Someday"]
    assert (found["count"], found["total_value"], found["open_count"]) == (4, 10_510, 3)
    # Won deals don't count towards expected revenue (R3).
    assert (found["open_value"], found["expected_revenue"]) == (1_510, 301)
    soonest = look_up(api, model, "find_deals", sort="close_date")["deals"]
    assert [deal["name"] for deal in soonest] == ["Late", "Won", "Soon", "Someday"]


def test_a_long_list_is_cut_but_counted_in_full(api: Api, model: ScriptedModel, engine: Engine) -> None:
    stamp = utc_now()
    rows = [{"name": f"Company {n}", "created_at": stamp, "updated_at": stamp} for n in range(30)]
    with engine.begin() as conn:
        conn.execute(insert(organizations), rows)
    found = look_up(api, model, "find_organizations", search="company")
    assert (found["count"], len(found["organizations"])) == (30, 25)
    assert "25 of 30" in found["note"]


def test_contacts_and_whole_records(api: Api, model: ScriptedModel) -> None:
    org = api.org(name="Acme", industry="Tools", notes="n" * 900)
    pat = api.contact(name="Pat Doe", organization_id=org["id"], status="customer", email="pat@acme.com")
    api.contact(name="Lee Roe")
    deal = api.deal(name="Big deal", organization_id=org["id"], contact_id=pat["id"], value=100)
    api.activity(deal_id=deal["id"], description="Sent terms", follow_up_date="2026-12-20")

    for args in ({"status": "customer"}, {"organization_id": org["id"]}, {"search": "pat acme"}):
        found = look_up(api, model, "find_contacts", **args)["contacts"]
        assert [contact["name"] for contact in found] == ["Pat Doe"]

    company = look_up(api, model, "get_record", kind="organization", id=org["id"])
    assert company["organization"]["notes"] == "n" * 900
    listed = look_up(api, model, "find_organizations")["organizations"][0]
    assert listed["notes"].endswith("(cut short)")
    assert company["contacts"]["count"] == company["deals"]["count"] == 1
    person = look_up(api, model, "get_record", kind="contact", id=pat["id"])
    assert person["activities"]["newest_first"][0]["description"] == "Sent terms"
    whole = look_up(api, model, "get_record", kind="deal", id=deal["id"])
    assert whole["activities"]["newest_first"][0]["record"]["name"] == "Big deal"

    late = look_up(api, model, "find_follow_ups", state="overdue")
    assert late["follow_ups"][0]["description"] == "Sent terms"
    assert look_up(api, model, "find_follow_ups", state="upcoming")["count"] == 0
    assert look_up(api, model, "get_dashboard")["key_figures"]["open_value"] == 100


def test_a_lookup_that_fails_is_explained_to_the_model(api: Api, model: ScriptedModel) -> None:
    assert "doesn't exist" in problem(api, model, "get_record", kind="deal", id=99)
    assert "allowed values" in problem(api, model, "find_deals", stage="maybe")
    assert "can't be used" in problem(api, model, "get_record", kind="deal", id=10**30)
    assert "no tool" in problem(api, model, "delete_deal", id=1)
    for bad in ("{not json", "[1]"):
        broken = calls(("find_deals", {}))
        broken["choices"][0]["message"]["tool_calls"][0]["function"]["arguments"] = bad
        model.replies = [broken, text("Sorry")]
        assert ask(api).status_code == 200
        assert "JSON" in model.told()["problem"]


# Proposing changes


def test_moving_a_deal_shows_what_follows_and_saves_nothing(api: Api, model: ScriptedModel) -> None:
    deal = api.deal(name="Renewal", stage="proposal", close_date="2027-03-01")
    change = propose(api, model, "edit_deal", id=deal["id"], stage="won", value=None, name="")
    assert change["title"] == "Move Renewal to Won"
    assert fields(change) == {
        "Stage": ("proposal", "won"),
        "Probability": (40, 100),
        "Close date": ("2027-03-01", "2026-12-21"),
    }
    assert api.get(f"/api/deals/{deal['id']}").json() == deal
    assert api.get(f"/api/deals/{deal['id']}/timeline").json() == []


def test_the_card_matches_what_confirming_saves(api: Api, model: ScriptedModel) -> None:
    acme, other = api.org(name="Acme"), api.org(name="Other")
    pat = api.contact(name="Pat Doe", organization_id=acme["id"])
    deal = api.deal(name="Renewal", organization_id=acme["id"], contact_id=pat["id"])
    change = propose(api, model, "edit_deal", id=deal["id"], organization_id=other["id"], probability=55)
    # Changing the organization drops a main contact who doesn't work there.
    assert fields(change) == {
        "Organization": ("Acme", "Other"),
        "Main contact": ("Pat Doe", None),
        "Probability": (10, 55),
    }
    saved = confirm(api, change)
    assert (saved["organization_name"], saved["contact_id"], saved["probability"]) == ("Other", None, 55)
    assert saved["updated_by"] == "Jane Smith"


def test_adding_each_kind_of_record(api: Api, model: ScriptedModel) -> None:
    change = propose(api, model, "add_organization", name="Acme", website="acme.com")
    assert fields(change) == {"Name": (None, "Acme"), "Website": (None, "https://acme.com")}
    org = confirm(api, change)
    change = propose(api, model, "add_contact", name="Pat Doe", organization_id=org["id"])
    assert fields(change)["Status"] == (None, "lead")
    pat = confirm(api, change)
    change = propose(
        api,
        model,
        "add_deal",
        name="Renewal",
        organization_id=org["id"],
        contact_id=pat["id"],
        stage="qualified",
        value=900,
    )
    assert fields(change)["Probability"] == (None, 20)
    assert confirm(api, change)["contact_name"] == "Pat Doe"


def test_editing_and_emptying_fields(api: Api, model: ScriptedModel) -> None:
    org = api.org(name="Acme", industry="Tools")
    change = propose(api, model, "edit_organization", id=org["id"], notes="VIP", clear=["industry"])
    assert fields(change) == {"Industry": ("Tools", None), "Notes": (None, "VIP")}
    assert confirm(api, change)["industry"] is None
    pat = api.contact(name="Pat Doe")
    change = propose(api, model, "edit_contact", id=pat["id"], status="customer")
    assert fields(change) == {"Status": ("lead", "customer")}
    assert confirm(api, change)["status"] == "customer"


def test_a_change_between_records_with_one_name_is_shown(api: Api, model: ScriptedModel) -> None:
    first, second = api.org(name="Acme"), api.org(name="Acme")
    pat = api.contact(name="Pat Doe", organization_id=first["id"])
    change = propose(api, model, "edit_contact", id=pat["id"], organization_id=second["id"])
    assert fields(change) == {"Organization": ("Acme", "Acme (a different one with the same name)")}
    assert "nothing to change" in problem(
        api, model, "edit_contact", id=pat["id"], organization_id=first["id"]
    )


def test_text_the_model_only_saw_part_of_is_not_saved(api: Api, model: ScriptedModel) -> None:
    note = api.activity(contact_id=api.contact()["id"], description="n" * 900)
    record = look_up(api, model, "get_record", kind="contact", id=note["contact_id"])
    seen = record["activities"]["newest_first"][0]["description"]
    refused = problem(api, model, "edit_activity", id=note["id"], description=f"{seen} and more")
    assert "edited by hand" in refused


def test_logging_an_activity(api: Api, model: ScriptedModel) -> None:
    pat = api.contact(name="Pat Doe")
    change = propose(
        api, model, "log_activity", type="call", contact_id=pat["id"], description="Asked for a quote"
    )
    assert change["title"] == "Log a call on Pat Doe"
    # No time means now, which the browser fills in.
    assert fields(change)["When it happened"] == (None, None)
    assert confirm(api, change)["description"] == "Asked for a quote"

    deal = api.deal(name="Renewal")
    change = propose(
        api,
        model,
        "log_activity",
        type="email",
        deal_id=deal["id"],
        description="Sent terms",
        occurred_at="2026-12-20T15:00",
        follow_up_date="2027-01-05",
    )
    assert change["title"] == "Log an email on Renewal"
    assert fields(change)["When it happened"] == (None, "2026-12-20T15:00:00")
    assert confirm(api, change)["follow_up_date"] == "2027-01-05"


def test_editing_an_activity(api: Api, model: ScriptedModel) -> None:
    deal = api.deal(name="Renewal")
    note = api.activity(deal_id=deal["id"], description="Sent terms", follow_up_date="2026-12-22")
    change = propose(api, model, "edit_activity", id=note["id"], done=True)
    assert (change["title"], change["about"]) == ("Mark the follow-up on Renewal done", "Sent terms")
    assert confirm(api, change)["done"] is True
    change = propose(api, model, "edit_activity", id=note["id"], occurred_at="2026-12-19T09:00")
    assert change["title"] == "Change the note on Renewal"
    assert confirm(api, change)["occurred_at"] == "2026-12-19T09:00:00Z"


def test_the_forms_rules_refuse_a_change(api: Api, model: ScriptedModel) -> None:
    deal = api.deal(name="Renewal")
    stranger = api.contact(name="Pat Doe")
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    moved = api.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    refused: list[tuple[str, str, dict[str, Any]]] = [
        ("Organization is required", "add_deal", {"name": "X", "stage": "new"}),
        (
            "must work at the deal's organization",
            "edit_deal",
            {"id": deal["id"], "contact_id": stranger["id"]},
        ),
        ("Name is required", "edit_deal", {"id": deal["id"], "clear": ["name"]}),
        ("no field called", "edit_deal", {"id": deal["id"], "clear": ["position"]}),
        ("nothing to change", "edit_deal", {"id": deal["id"], "stage": "proposal"}),
        ("doesn't exist", "edit_deal", {"id": 999, "value": 1}),
        ("isn't a field that can be set", "edit_deal", {"id": deal["id"], "created_by": "Sam"}),
        ("email address", "add_contact", {"name": "Pat", "email": "nope"}),
        ("either a contact or a deal", "log_activity", {"type": "note", "description": "x"}),
        ("recorded by the app", "edit_activity", {"id": moved["id"], "description": "x"}),
        (
            "no time zone",
            "log_activity",
            {
                "type": "note",
                "description": "x",
                "deal_id": deal["id"],
                "occurred_at": "2026-12-20T15:00Z",
            },
        ),
    ]
    for reason, tool, args in refused:
        assert reason in problem(api, model, tool, **args), tool


def test_only_one_change_at_a_time(api: Api, model: ScriptedModel) -> None:
    first, second = api.deal(name="One"), api.deal(name="Two")
    model.replies = [
        calls(
            ("edit_deal", {"id": first["id"], "stage": "lost"}),
            ("edit_deal", {"id": second["id"], "stage": "lost"}),
        ),
        text("I can only do one at a time. Which first?"),
    ]
    assert ask(api).json()["change"] is None
    assert "one change" in model.told()["problem"]


def test_preview_shows_the_change_as_it_would_be_now(api: Api, model: ScriptedModel) -> None:
    deal = api.deal(name="Renewal", value=100)
    change = propose(api, model, "edit_deal", id=deal["id"], value=300)
    asked = {"tool": change["tool"], "arguments": change["arguments"]}
    assert api.post("/api/assistant/preview", json=asked).json() == change
    api.patch(f"/api/deals/{deal['id']}", json={"value": 200})
    assert fields(api.post("/api/assistant/preview", json=asked).json()) == {"Value": (200, 300)}
    api.delete(f"/api/deals/{deal['id']}")
    assert api.post("/api/assistant/preview", json=asked).status_code == 404
    for tool, args in (("delete_deal", {"id": 1}), ("edit_deal", {"id": 1, "value": -5}), ("edit_deal", {})):
        assert api.post("/api/assistant/preview", json={"tool": tool, "arguments": args}).status_code == 422


# Safety


def test_the_assistants_connection_cannot_write(engine: Engine) -> None:
    write = insert(organizations).values(name="Sneaky")
    with pytest.raises(OperationalError, match="readonly"), read_only_conn(engine) as conn:
        conn.execute(write)
    with engine.connect() as conn:
        assert conn.connection.cursor().execute("PRAGMA query_only").fetchone() == (0,)


def test_what_openrouter_is_sent(api: Api, model: ScriptedModel) -> None:
    api.deal(name="Renewal", organization_id=api.org(name="Acme")["id"])
    history = [
        {"role": "user", "text": "Find Renewal"},
        {"role": "assistant", "text": "Here", "records": [{"kind": "deal", "id": 1, "name": "Renewal"}]},
        {"role": "user", "text": "What's its stage?"},
    ]
    model.replies = [calls(("find_deals", {})), text("New")]
    assert ask(api, messages=history).status_code == 200
    first = model.sent(0)
    assert first["model"] == "openrouter/free"
    assert first["provider"] == {"data_collection": "deny", "require_parameters": True}
    assert "Monday, 2026-12-21, 10:15" in first["messages"][0]["content"]
    assert '"id": 1' in first["messages"][2]["content"]
    everything = b"".join(request.content for request in model.requests).decode()
    for private in (KEY, "jane.smith", "11111111-1111", "Bearer"):
        assert private not in everything
    assert model.requests[0].headers["authorization"] == f"Bearer {KEY}"


def test_the_models_thinking_goes_back_with_the_result(api: Api, model: ScriptedModel) -> None:
    first = calls(("find_deals", {}))
    thinking = [{"type": "reasoning.text", "text": "Look at the deals first"}]
    first["choices"][0]["message"]["reasoning_details"] = thinking
    model.replies = [first, text("None yet")]
    assert ask(api).json()["text"] == "None yet"
    assert model.sent()["messages"][-2]["reasoning_details"] == thinking


def test_nothing_private_is_logged(
    api: Api, model: ScriptedModel, caplog: pytest.LogCaptureFixture, app: FastAPI
) -> None:
    caplog.set_level(logging.DEBUG)
    model.replies = [refusal(500)]
    ask(api, "Tell me about Quasimodo")
    assert "Quasimodo" not in caplog.text
    assert KEY not in caplog.text
    assert KEY not in repr(app.state.settings)


def test_no_tool_deletes(api: Api, model: ScriptedModel) -> None:
    model.replies = [text("Hello")]
    ask(api)
    names = [tool["function"]["name"] for tool in model.sent()["tools"]]
    assert len(names) == 14
    assert not [name for name in names if "delete" in name or "remove" in name]


# When it isn't working


def test_without_a_key_only_the_assistant_stops(api: Api) -> None:
    reply = ask(api)
    assert reply.status_code == 503
    assert reply.json()["detail"] == openrouter.NOT_SET_UP
    assert api.get("/api/deals").status_code == 200


@pytest.mark.parametrize(
    ("reply", "message", "tries"),
    [
        (refusal(401), openrouter.NOT_SET_UP, 1),
        (refusal(403), openrouter.NOT_SET_UP, 1),
        (refusal(402), openrouter.LIMIT_REACHED, 1),
        (refusal(429), openrouter.LIMIT_REACHED, 1),
        (refusal(429, provider_name="Busy Inc"), openrouter.NO_MODEL, 3),
        (refusal(404), openrouter.NO_MODEL, 1),
        (refusal(503), openrouter.NO_MODEL, 3),
        (refusal(502), openrouter.FAILED, 3),
        (httpx.Response(200, json={"error": {"code": 429}}), openrouter.LIMIT_REACHED, 1),
        (httpx.Response(200, text="<html>"), openrouter.FAILED, 3),
        (httpx.Response(200, json=[]), openrouter.FAILED, 3),
        (text(""), openrouter.FAILED, 3),
        (httpx.Response(200, content=b"x" * (openrouter.MAX_REPLY_BYTES + 1)), openrouter.FAILED, 1),
        (httpx.ConnectError("no"), openrouter.FAILED, 3),
    ],
)
def test_each_problem_in_plain_words(
    api: Api, model: ScriptedModel, reply: Any, message: str, tries: int
) -> None:
    model.replies = [reply]
    response = ask(api)
    assert (response.status_code, response.json()["detail"]) == (503, message)
    assert len(model.requests) == tries


def test_a_busy_model_gets_two_more_tries(api: Api, model: ScriptedModel) -> None:
    busy = refusal(429, provider_name="Busy Inc")
    model.replies = [busy, busy, text("Hello")]
    assert ask(api).json()["text"] == "Hello"


def test_it_stops_after_six_requests(api: Api, model: ScriptedModel) -> None:
    model.replies = [calls(("find_deals", {}))]
    response = ask(api)
    assert (response.status_code, response.json()["detail"]) == (503, openrouter.TOO_LONG)
    assert len(model.requests) == 6


def test_it_stops_when_out_of_time(api: Api, model: ScriptedModel, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(openrouter, "MAX_SECONDS", 0)
    model.replies = [text("Hello")]
    assert ask(api).json()["detail"] == openrouter.TOO_LONG
    assert model.requests == []


def test_a_reply_that_stalls_part_way_is_given_up_on(
    api: Api, model: ScriptedModel, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Stalls(httpx.AsyncByteStream):
        async def __aiter__(self) -> AsyncIterator[bytes]:
            yield b" "
            await asyncio.sleep(30)

    monkeypatch.setattr(openrouter, "MAX_SECONDS", 0.2)
    model.replies = [httpx.Response(200, stream=Stalls())]
    started = time.monotonic()
    assert ask(api).json()["detail"] == openrouter.TOO_LONG
    assert time.monotonic() - started < 0.9


def test_messages_it_refuses(api: Api, model: ScriptedModel) -> None:
    def user(content: str) -> dict[str, str]:
        return {"role": "user", "text": content}

    for messages in (
        [],
        [user("")],
        [user("x" * 2_001)],
        [user("x")] * 21,
        [{"role": "assistant", "text": "x"}],
    ):
        assert ask(api, messages=messages).status_code == 422
    assert ask(api, messages=[{"role": "system", "text": "x"}]).status_code == 422
    assert model.requests == []
