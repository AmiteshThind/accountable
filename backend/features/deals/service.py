"""Deals: database work and rules (R1–R7, B2)."""

from datetime import date
from typing import Any

from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from backend.core.clock import utc_now
from backend.core.errors import Invalid, NotFound
from backend.core.schema import activities, contacts, deals, organizations
from backend.domain.deals import (
    apply_stage_change,
    default_probability,
    expected_revenue,
    is_late,
    stage_change_text,
)
from backend.domain.stages import Stage, is_closed
from backend.features.common import require_not_null, row_dict
from backend.features.deals.models import DealCreate, DealMove, DealUpdate
from backend.features.deals.positions import position_between, renumber, top_position
from backend.features.people.service import author_emails


def _select():
    return select(
        deals,
        *author_emails(deals),
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        )
    )


def _with_figures(row: dict[str, Any], today: date) -> dict[str, Any]:
    close = date.fromisoformat(row["close_date"]) if row["close_date"] else None
    row["expected"] = expected_revenue(row["value"], row["probability"])
    row["late"] = is_late(row["stage"], close, today)
    return row


def deal_rows(conn: Connection, today: date, *where: ColumnElement[bool]) -> list[dict[str, Any]]:
    query = _select().where(*where).order_by(deals.c.position, deals.c.id)
    return [_with_figures(row_dict(r), today) for r in conn.execute(query).mappings()]


def get_row(conn: Connection, deal_id: int, today: date) -> dict[str, Any]:
    row = conn.execute(_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("deal")
    return _with_figures(row_dict(row), today)


def raw_row(conn: Connection, deal_id: int) -> Any:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("deal")
    return row


def _check_organization(conn: Connection, org_id: int) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise Invalid("That organization doesn't exist. Pick another one.", field="organization_id")


def _check_contact(conn: Connection, contact_id: int | None, org_id: int) -> None:
    """R7: the main contact must be one of the organization's contacts when it's chosen."""
    if contact_id is None:
        return
    found = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
    if found is None:
        raise Invalid("That contact doesn't exist. Pick another one.", field="contact_id")
    if found[0] != org_id:
        raise Invalid("The main contact must work at the deal's organization.", field="contact_id")


def record_stage_change(
    conn: Connection, deal_id: int, from_stage: Stage, to_stage: Stage, author: str
) -> None:
    """R5: a system entry on the deal's timeline."""
    now = utc_now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            description=stage_change_text(from_stage, to_stage),
            occurred_at=now,
            done=False,
            from_stage=from_stage,
            to_stage=to_stage,
            created_at=now,
            created_by=author,
            updated_at=now,
            updated_by=author,
        )
    )


def list_deals(conn: Connection, today: date) -> list[dict[str, Any]]:
    return deal_rows(conn, today)


def plan_create(conn: Connection, body: DealCreate, today: date) -> dict[str, Any]:
    """The values a new deal gets, without saving it."""
    _check_organization(conn, body.organization_id)
    _check_contact(conn, body.contact_id, body.organization_id)
    manual = body.probability is not None
    close_date = body.close_date
    if close_date is None and is_closed(body.stage):
        close_date = today
    return {
        "name": body.name,
        "organization_id": body.organization_id,
        "contact_id": body.contact_id,
        "stage": body.stage,
        "value": body.value,
        "probability": body.probability if manual else default_probability(body.stage),
        "probability_manual": manual,
        "close_date": close_date,
    }


def create_deal(conn: Connection, body: DealCreate, today: date, author: str) -> dict[str, Any]:
    values = plan_create(conn, body, today)
    now = utc_now()
    result = conn.execute(
        insert(deals).values(
            **values,
            position=top_position(conn, body.stage),  # B5: new cards go to the top
            created_at=now,
            created_by=author,
            updated_at=now,
            updated_by=author,
        )
    )
    assert result.inserted_primary_key is not None
    return get_row(conn, result.inserted_primary_key[0], today)


def plan_update(conn: Connection, current: Any, body: DealUpdate, today: date) -> dict[str, Any]:
    """The values an edit would set, including what follows from it, without saving them."""
    data = body.model_dump(exclude_unset=True)
    require_not_null(data, "name", "organization_id", "stage", "value")
    values: dict[str, Any] = {}

    org_id = data.get("organization_id", current["organization_id"])
    if "organization_id" in data and org_id != current["organization_id"]:
        _check_organization(conn, org_id)
        if "contact_id" not in data and current["contact_id"] is not None:
            owner = conn.execute(
                select(contacts.c.organization_id).where(contacts.c.id == current["contact_id"])
            ).scalar()
            if owner != org_id:
                values["contact_id"] = None
    if "contact_id" in data and (
        data["contact_id"] != current["contact_id"] or org_id != current["organization_id"]
    ):
        _check_contact(conn, data["contact_id"], org_id)

    new_stage = data.get("stage", current["stage"])
    if new_stage != current["stage"]:
        change = apply_stage_change(new_stage, current["close_date"], today)
        values.update(
            probability=change.probability,
            probability_manual=change.probability_manual,
            close_date=change.close_date,
        )

    for field in ("name", "organization_id", "contact_id", "stage", "value", "close_date"):
        if field in data:
            values[field] = data[field]
    if "probability" in data:
        if data["probability"] is None:
            values["probability"] = default_probability(new_stage)
            values["probability_manual"] = False
        elif data["probability"] == current["probability"]:
            pass  # not changed by the person, so the stage rule (or the manual flag) stands
        else:
            values["probability"] = data["probability"]
            values["probability_manual"] = True
    return values


def update_deal(conn: Connection, deal_id: int, body: DealUpdate, today: date, author: str) -> dict[str, Any]:
    current = raw_row(conn, deal_id)
    values = plan_update(conn, current, body, today)
    new_stage = values.get("stage", current["stage"])
    if new_stage != current["stage"]:
        values["position"] = top_position(conn, new_stage)
        record_stage_change(conn, deal_id, current["stage"], new_stage, author)
    if values:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**values, updated_at=utc_now(), updated_by=author)
        )
    return get_row(conn, deal_id, today)


def _neighbour_position(conn: Connection, neighbour_id: int | None, deal_id: int, stage: str) -> float | None:
    if neighbour_id is None:
        return None
    if neighbour_id == deal_id:
        raise Invalid("A card can't be placed next to itself.")
    row = conn.execute(select(deals.c.stage, deals.c.position).where(deals.c.id == neighbour_id)).first()
    if row is None or row[0] != stage:
        raise Invalid("The board has changed since it was loaded. Refresh the page and try again.")
    return float(row[1])


def move_deal(conn: Connection, deal_id: int, body: DealMove, today: date, author: str) -> dict[str, Any]:
    """B2: sets the stage (with R1, R4 and R5) and a position between the given neighbours."""
    current = raw_row(conn, deal_id)
    above = _neighbour_position(conn, body.before_id, deal_id, body.stage)
    below = _neighbour_position(conn, body.after_id, deal_id, body.stage)
    if above is not None and below is not None and above >= below:
        raise Invalid("The board has changed since it was loaded. Refresh the page and try again.")
    position = position_between(above, below)
    if position is None:
        renumber(conn, body.stage, exclude_id=deal_id)
        above = _neighbour_position(conn, body.before_id, deal_id, body.stage)
        below = _neighbour_position(conn, body.after_id, deal_id, body.stage)
        position = position_between(above, below)
        assert position is not None
    values: dict[str, Any] = {"position": position}
    if body.stage != current["stage"]:
        change = apply_stage_change(body.stage, current["close_date"], today)
        values.update(
            stage=body.stage,
            probability=change.probability,
            probability_manual=change.probability_manual,
            close_date=change.close_date,
        )
        record_stage_change(conn, deal_id, current["stage"], body.stage, author)
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(**values, updated_at=utc_now(), updated_by=author)
    )
    return get_row(conn, deal_id, today)


def delete_impact(conn: Connection, deal_id: int) -> dict[str, int]:
    raw_row(conn, deal_id)
    n = conn.execute(select(func.count(activities.c.id)).where(activities.c.deal_id == deal_id)).scalar_one()
    return {"activities": n}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """D3: its activities, including stage changes, go by cascade."""
    raw_row(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
