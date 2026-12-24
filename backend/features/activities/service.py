"""Activities and follow-ups (P5, Decision 6)."""

from typing import Any

from sqlalchemy import ColumnElement, Connection, Select, delete, insert, select, update

from backend.core.clock import to_utc_naive, utc_now
from backend.core.errors import Invalid, NotFound
from backend.core.schema import activities, contacts, deals, organizations
from backend.features.activities.models import ActivityCreate, ActivityUpdate
from backend.features.common import require_not_null, row_dict
from backend.features.people.service import author_emails

_contact_org = organizations.alias("contact_org")
_deal_org = organizations.alias("deal_org")


def activity_select() -> Select[Any]:
    return select(
        activities,
        *author_emails(activities),
        contacts.c.name.label("contact_name"),
        _contact_org.c.name.label("contact_organization_name"),
        deals.c.name.label("deal_name"),
        _deal_org.c.name.label("deal_organization_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(_contact_org, contacts.c.organization_id == _contact_org.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .outerjoin(_deal_org, deals.c.organization_id == _deal_org.c.id)
    )


def shape(row: Any) -> dict[str, Any]:
    """An activity with the record it belongs to, ready to show."""
    data = row_dict(row)
    if data["deal_id"] is not None:
        record = {
            "kind": "deal",
            "id": data["deal_id"],
            "name": data["deal_name"],
            "organization_name": data["deal_organization_name"],
        }
    else:
        record = {
            "kind": "contact",
            "id": data["contact_id"],
            "name": data["contact_name"],
            "organization_name": data["contact_organization_name"],
        }
    for key in ("contact_name", "contact_organization_name", "deal_name", "deal_organization_name"):
        data.pop(key)
    data["record"] = record
    return data


def activity_rows(
    conn: Connection, *where: ColumnElement[bool], limit: int | None = None
) -> list[dict[str, Any]]:
    query = activity_select().where(*where).order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    if limit is not None:
        query = query.limit(limit)
    return [shape(r) for r in conn.execute(query).mappings()]


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("activity")
    return shape(row)


def _editable(conn: Connection, activity_id: int) -> None:
    kind = conn.execute(select(activities.c.type).where(activities.c.id == activity_id)).scalar()
    if kind is None:
        raise NotFound("activity")
    if kind == "stage_change":
        raise Invalid("Stage changes are recorded by the app and can't be edited or deleted.")


def check_record(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    """An activity belongs to one contact or one deal, which must exist."""
    if (contact_id is None) == (deal_id is None):
        raise Invalid("Log the activity on either a contact or a deal.")
    if contact_id is not None:
        if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
            raise Invalid("That contact doesn't exist. It may have been deleted.", field="contact_id")
    elif conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise Invalid("That deal doesn't exist. It may have been deleted.", field="deal_id")


def plan_update(conn: Connection, activity_id: int, body: ActivityUpdate) -> dict[str, Any]:
    """The values an edit would set, without saving them."""
    _editable(conn, activity_id)
    data = body.model_dump(exclude_unset=True)
    require_not_null(data, "type", "description", "occurred_at", "done")
    if data.get("occurred_at") is not None:
        data["occurred_at"] = to_utc_naive(data["occurred_at"])
    return data


def create_activity(conn: Connection, body: ActivityCreate, author: str) -> dict[str, Any]:
    check_record(conn, body.contact_id, body.deal_id)
    values = body.model_dump()
    values["occurred_at"] = to_utc_naive(body.occurred_at)
    now = utc_now()
    result = conn.execute(
        insert(activities).values(
            **values, created_at=now, created_by=author, updated_at=now, updated_by=author
        )
    )
    assert result.inserted_primary_key is not None
    return get_activity(conn, result.inserted_primary_key[0])


def update_activity(conn: Connection, activity_id: int, body: ActivityUpdate, author: str) -> dict[str, Any]:
    data = plan_update(conn, activity_id, body)
    if data:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**data, updated_at=utc_now(), updated_by=author)
        )
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    """D4: only this activity."""
    _editable(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
