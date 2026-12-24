"""Works out exactly what a change would do, without saving it (C10, C12, X18).

The reply holds the card's fields and the request the browser sends to the usual API on Confirm.
"""

from collections.abc import Mapping
from datetime import date, datetime
from typing import Any, NamedTuple

from pydantic import BaseModel
from sqlalchemy import Connection, Table, select

from backend.core.clock import iso_utc
from backend.core.errors import Invalid
from backend.core.schema import contacts, deals, organizations
from backend.domain.stages import LABELS
from backend.features.activities import service as activity_service
from backend.features.activities.models import ActivityUpdate
from backend.features.assistant.lookups import CUT_SHORT
from backend.features.assistant.models import (
    CHANGES,
    EditActivity,
    EditContact,
    EditDeal,
    EditOrganization,
    LogActivity,
)
from backend.features.contacts import service as contact_service
from backend.features.contacts.models import ContactCreate, ContactUpdate
from backend.features.deals import service as deal_service
from backend.features.deals.models import DealCreate, DealUpdate
from backend.features.organizations import service as organization_service
from backend.features.organizations.models import OrganizationCreate, OrganizationUpdate

Values = Mapping[str, Any]


class CardField(NamedTuple):
    label: str
    kind: str = "text"


FIELDS = {
    "name": CardField("Name"),
    "type": CardField("Type", "activity"),
    "website": CardField("Website"),
    "industry": CardField("Industry"),
    "email": CardField("Email"),
    "phone": CardField("Phone"),
    "job_title": CardField("Job title"),
    "organization_id": CardField("Organization"),
    "contact_id": CardField("Main contact"),
    "status": CardField("Status", "status"),
    "stage": CardField("Stage", "stage"),
    "value": CardField("Value", "money"),
    "probability": CardField("Probability", "percent"),
    "close_date": CardField("Close date", "date"),
    "description": CardField("Description"),
    "occurred_at": CardField("When it happened", "time"),
    "follow_up_date": CardField("Follow-up date", "date"),
    "done": CardField("Follow-up done", "yes_no"),
    "notes": CardField("Notes"),
}
NAMED_BY_ID: dict[str, Table] = {"organization_id": organizations, "contact_id": contacts}


def tidy(arguments: dict[str, Any]) -> dict[str, Any]:
    """Drops the nulls and blanks models send for fields they mean to leave alone."""
    return {name: value for name, value in arguments.items() if value is not None and value != ""}


def propose(conn: Connection, tool: str, arguments: dict[str, Any], today: date) -> dict[str, Any]:
    if tool not in CHANGES:
        raise Invalid("That isn't something the assistant can change.")
    args = CHANGES[tool][0].model_validate(tidy(arguments))
    return {"tool": tool, "arguments": tidy(arguments), **_BUILDERS[tool](conn, args, today)}


def _name(conn: Connection, table: Table, record_id: int | None) -> str | None:
    if record_id is None:
        return None
    return conn.execute(select(table.c.name).where(table.c.id == record_id)).scalar()


def _shown(conn: Connection, name: str, value: Any) -> Any:
    if name in NAMED_BY_ID:
        return _name(conn, NAMED_BY_ID[name], value)
    if isinstance(value, datetime):
        return iso_utc(value)
    return value.isoformat() if isinstance(value, date) else value


def _card_fields(conn: Connection, before: Values, after: Values) -> list[dict[str, Any]]:
    fields = []
    for name, field in FIELDS.items():
        if name not in after:
            continue
        old, new = _shown(conn, name, before.get(name)), _shown(conn, name, after[name])
        is_same = before.get(name) == after[name] if name in NAMED_BY_ID else old == new
        if not is_same and old is not None and old == new:
            new = f"{new} (a different one with the same name)"
        if not is_same:
            fields.append({"label": field.label, "kind": field.kind, "before": old, "after": new})
    return fields


def _new(
    conn: Connection, title: str, path: str, record_kind: str, body: BaseModel, values: Values
) -> dict[str, Any]:
    return {
        "title": title,
        "fields": _card_fields(conn, {}, values),
        "record": {"kind": record_kind, "id": None, "name": values["name"]},
        "request": {
            "method": "POST",
            "path": path,
            "body": body.model_dump(mode="json", exclude_unset=True),
        },
    }


def _changed(
    conn: Connection,
    title: str,
    path: str,
    record: dict[str, Any],
    body: BaseModel,
    before: Values,
    after: Values,
) -> dict[str, Any]:
    fields = _card_fields(conn, before, after)
    if not fields:
        raise Invalid("The record already has those values, so there's nothing to change.")
    return {
        "title": title,
        "fields": fields,
        "record": record,
        "request": {
            "method": "PATCH",
            "path": path,
            "body": body.model_dump(mode="json", exclude_unset=True),
        },
    }


def _update_body[Body: BaseModel](
    args: EditOrganization | EditContact | EditDeal | EditActivity, model: type[Body]
) -> Body:
    values = {name: getattr(args, name) for name in args.model_fields_set - {"id", "clear"}}
    if any(isinstance(value, str) and CUT_SHORT in value for value in values.values()):
        # The model only saw part of a long text, so saving its version would lose the rest.
        raise Invalid("That text is too long for the assistant to edit. It has to be edited by hand.")
    for name in args.clear:
        if name not in model.model_fields:
            raise Invalid(f"There's no field called {name[:50]} to empty.")
        values[name] = None
    return model.model_validate(values)


def _add_organization(conn: Connection, args: OrganizationCreate, _today: date) -> dict[str, Any]:
    title = f"Add organization {args.name}"
    return _new(conn, title, "/organizations", "organization", args, args.model_dump())


def _edit_organization(conn: Connection, args: EditOrganization, _today: date) -> dict[str, Any]:
    before = organization_service.get_summary(conn, args.id)
    body = _update_body(args, OrganizationUpdate)
    after = organization_service.plan_update(body)
    record = {"kind": "organization", "id": args.id, "name": before["name"]}
    return _changed(
        conn, f"Change {before['name']}", f"/organizations/{args.id}", record, body, before, after
    )


def _add_contact(conn: Connection, args: ContactCreate, _today: date) -> dict[str, Any]:
    values = contact_service.plan_create(conn, args)
    return _new(conn, f"Add contact {args.name}", "/contacts", "contact", args, values)


def _edit_contact(conn: Connection, args: EditContact, _today: date) -> dict[str, Any]:
    before = contact_service.get_row(conn, args.id)
    body = _update_body(args, ContactUpdate)
    after = contact_service.plan_update(conn, body)
    record = {"kind": "contact", "id": args.id, "name": before["name"]}
    return _changed(conn, f"Change {before['name']}", f"/contacts/{args.id}", record, body, before, after)


def _add_deal(conn: Connection, args: DealCreate, today: date) -> dict[str, Any]:
    values = deal_service.plan_create(conn, args, today)
    return _new(conn, f"Add deal {args.name}", "/deals", "deal", args, values)


def _edit_deal(conn: Connection, args: EditDeal, today: date) -> dict[str, Any]:
    before = deal_service.raw_row(conn, args.id)
    body = _update_body(args, DealUpdate)
    after = deal_service.plan_update(conn, before, body, today)
    moved = after.get("stage", before["stage"]) != before["stage"]
    title = f"Move {before['name']} to {LABELS[after['stage']]}" if moved else f"Change {before['name']}"
    record = {"kind": "deal", "id": args.id, "name": before["name"]}
    return _changed(conn, title, f"/deals/{args.id}", record, body, before, after)


def _only_local(value: datetime | None) -> None:
    # The browser turns it into UTC, because only the browser knows the person's time zone.
    if value is not None and value.tzinfo is not None:
        raise Invalid("Give the time in the person's local time, with no time zone.")


def _log_activity(conn: Connection, args: LogActivity, _today: date) -> dict[str, Any]:
    _only_local(args.occurred_at)
    activity_service.check_record(conn, args.contact_id, args.deal_id)
    body = ActivityUpdate.model_validate(
        args.model_dump(exclude={"contact_id", "deal_id"}, exclude_none=True)
    )
    if args.deal_id is not None:
        record = {"kind": "deal", "id": args.deal_id, "name": _name(conn, deals, args.deal_id)}
    else:
        record = {"kind": "contact", "id": args.contact_id, "name": _name(conn, contacts, args.contact_id)}
    fields = _card_fields(conn, {}, body.model_dump(exclude_unset=True, exclude={"occurred_at"}))
    when = args.occurred_at.isoformat() if args.occurred_at else None
    return {
        "title": f"Log {'an email' if args.type == 'email' else f'a {args.type}'} on {record['name']}",
        # No time means now, which the browser fills in when the change is confirmed.
        "fields": [*fields, {"label": "When it happened", "kind": "time", "before": None, "after": when}],
        "record": record,
        "request": {
            "method": "POST",
            "path": "/activities",
            "body": {
                **body.model_dump(mode="json", exclude_unset=True),
                f"{record['kind']}_id": record["id"],
                "occurred_at": when,
            },
        },
    }


def _edit_activity(conn: Connection, args: EditActivity, _today: date) -> dict[str, Any]:
    _only_local(args.occurred_at)
    before = activity_service.get_activity(conn, args.id)
    body = _update_body(args, ActivityUpdate)
    after = activity_service.plan_update(conn, args.id, body)
    if args.occurred_at is not None:
        after["occurred_at"] = args.occurred_at.isoformat()  # still local, so not marked as UTC
    owner = {key: before["record"][key] for key in ("kind", "id", "name")}
    title = f"Change the {before['type']} on {owner['name']}"
    if set(after) == {"done"}:
        title = f"Mark the follow-up on {owner['name']} {'done' if after['done'] else 'not done'}"
    card = _changed(conn, title, f"/activities/{args.id}", owner, body, before, after)
    # Says which activity it is, since a timeline can hold many.
    return {**card, "about": before["description"]}


_BUILDERS: dict[str, Any] = {
    "add_organization": _add_organization,
    "edit_organization": _edit_organization,
    "add_contact": _add_contact,
    "edit_contact": _edit_contact,
    "add_deal": _add_deal,
    "edit_deal": _edit_deal,
    "log_activity": _log_activity,
    "edit_activity": _edit_activity,
}
