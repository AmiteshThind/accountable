"""Organizations: database work and rules."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend.core.clock import utc_now
from backend.core.errors import NotFound
from backend.core.schema import activities, contacts, deals, organizations
from backend.domain.stages import OPEN_STAGES
from backend.features.common import require_not_null, row_dict
from backend.features.contacts.service import contact_rows
from backend.features.deals.service import deal_rows
from backend.features.organizations.models import OrganizationCreate, OrganizationUpdate
from backend.features.people.service import author_emails


def _summary_select():
    contact_count = (
        select(func.count(contacts.c.id))
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    open_deals = deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES)
    open_deal_count = select(func.count(deals.c.id)).where(*open_deals).scalar_subquery()
    open_value = select(func.coalesce(func.sum(deals.c.value), 0)).where(*open_deals).scalar_subquery()
    return select(
        organizations,
        *author_emails(organizations),
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
        open_value.label("open_value"),
    )


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(_summary_select().order_by(organizations.c.name, organizations.c.id)).mappings()
    return [row_dict(r) for r in rows]


def get_summary(conn: Connection, org_id: int) -> dict[str, Any]:
    row = conn.execute(_summary_select().where(organizations.c.id == org_id)).mappings().first()
    if row is None:
        raise NotFound("organization")
    return row_dict(row)


def get_organization(conn: Connection, org_id: int, today: date) -> dict[str, Any]:
    org = get_summary(conn, org_id)
    org["contacts"] = contact_rows(conn, contacts.c.organization_id == org_id)
    org["deals"] = deal_rows(conn, today, deals.c.organization_id == org_id)
    return org


def create_organization(conn: Connection, body: OrganizationCreate, author: str) -> dict[str, Any]:
    now = utc_now()
    new_id = conn.execute(
        insert(organizations).values(
            **body.model_dump(), created_at=now, created_by=author, updated_at=now, updated_by=author
        )
    ).inserted_primary_key
    assert new_id is not None
    return get_summary(conn, new_id[0])


def plan_update(body: OrganizationUpdate) -> dict[str, Any]:
    """The values an edit would set, without saving them."""
    data = body.model_dump(exclude_unset=True)
    require_not_null(data, "name")
    return data


def update_organization(
    conn: Connection, org_id: int, body: OrganizationUpdate, author: str
) -> dict[str, Any]:
    get_summary(conn, org_id)
    data = plan_update(body)
    if data:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**data, updated_at=utc_now(), updated_by=author)
        )
    return get_summary(conn, org_id)


def delete_impact(conn: Connection, org_id: int) -> dict[str, int]:
    get_summary(conn, org_id)
    contact_ids = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    n_contacts = conn.execute(select(func.count()).select_from(contact_ids.subquery())).scalar_one()
    n_deals = conn.execute(select(func.count()).select_from(deal_ids.subquery())).scalar_one()
    n_activities = conn.execute(
        select(func.count(activities.c.id)).where(
            or_(activities.c.contact_id.in_(contact_ids), activities.c.deal_id.in_(deal_ids))
        )
    ).scalar_one()
    return {"contacts": n_contacts, "deals": n_deals, "activities": n_activities}


def delete_organization(conn: Connection, org_id: int) -> None:
    """D1: the database cascades to its contacts, deals and all their activities."""
    get_summary(conn, org_id)
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
