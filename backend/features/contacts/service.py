"""Contacts: database work and rules."""

from datetime import date
from typing import Any

from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from backend.core.clock import utc_now
from backend.core.errors import Invalid, NotFound
from backend.core.schema import activities, contacts, deals, organizations
from backend.features.common import require_not_null, row_dict
from backend.features.contacts.models import ContactCreate, ContactUpdate
from backend.features.deals.service import deal_rows
from backend.features.people.service import author_emails


def _select():
    return select(
        contacts, *author_emails(contacts), organizations.c.name.label("organization_name")
    ).select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))


def contact_rows(conn: Connection, *where: ColumnElement[bool]) -> list[dict[str, Any]]:
    query = _select().where(*where).order_by(contacts.c.name, contacts.c.id)
    return [row_dict(r) for r in conn.execute(query).mappings()]


def get_row(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("contact")
    return row_dict(row)


def _check_organization(conn: Connection, org_id: int | None) -> None:
    if org_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first()
    if found is None:
        raise Invalid("That organization doesn't exist. Pick another one.", field="organization_id")


def list_contacts(conn: Connection) -> list[dict[str, Any]]:
    return contact_rows(conn)


def get_contact(conn: Connection, contact_id: int, today: date) -> dict[str, Any]:
    contact = get_row(conn, contact_id)
    org_id = contact["organization_id"]
    contact["organization"] = (
        {"id": org_id, "name": contact["organization_name"]} if org_id is not None else None
    )
    contact["deals"] = deal_rows(conn, today, deals.c.contact_id == contact_id)
    return contact


def plan_create(conn: Connection, body: ContactCreate) -> dict[str, Any]:
    """The values a new contact gets, without saving it."""
    _check_organization(conn, body.organization_id)
    return body.model_dump()


def plan_update(conn: Connection, body: ContactUpdate) -> dict[str, Any]:
    """The values an edit would set, without saving them."""
    data = body.model_dump(exclude_unset=True)
    require_not_null(data, "name", "status")
    if "organization_id" in data:
        _check_organization(conn, data["organization_id"])
    return data


def create_contact(conn: Connection, body: ContactCreate, author: str) -> dict[str, Any]:
    values = plan_create(conn, body)
    now = utc_now()
    key = conn.execute(
        insert(contacts).values(
            **values, created_at=now, created_by=author, updated_at=now, updated_by=author
        )
    )
    assert key.inserted_primary_key is not None
    return get_row(conn, key.inserted_primary_key[0])


def update_contact(conn: Connection, contact_id: int, body: ContactUpdate, author: str) -> dict[str, Any]:
    """R8: status only changes when it's sent here."""
    get_row(conn, contact_id)
    data = plan_update(conn, body)
    if data:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**data, updated_at=utc_now(), updated_by=author)
        )
    return get_row(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> dict[str, int]:
    get_row(conn, contact_id)
    n_activities = conn.execute(
        select(func.count(activities.c.id)).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    n_deals = conn.execute(
        select(func.count(deals.c.id)).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    return {"activities": n_activities, "deals_unlinked": n_deals}


def delete_contact(conn: Connection, contact_id: int) -> None:
    """D2: their activities go (cascade); their deals stay with no main contact (SET NULL)."""
    get_row(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
