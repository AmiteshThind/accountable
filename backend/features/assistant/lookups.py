"""What the assistant can look up (C5). Everything here only reads."""

from collections.abc import Callable
from datetime import date, datetime, timedelta
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Connection

from backend.domain.stages import Stage, is_open
from backend.features.activities.timelines import contact_timeline, deal_timeline
from backend.features.assistant.models import RecordKind
from backend.features.contacts.models import Status
from backend.features.contacts.service import get_contact, list_contacts
from backend.features.dashboard.service import build_dashboard
from backend.features.deals.service import get_row, list_deals
from backend.features.organizations.service import get_organization, list_organizations

MAX_ROWS = 25
MAX_TEXT = 500
CUT_SHORT = "… (cut short)"

Row = dict[str, Any]


class Lookup(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FindOrganizations(Lookup):
    search: str | None = Field(default=None, description="Part of its name or industry")


class FindContacts(Lookup):
    search: str | None = Field(default=None, description="Part of their name, email or organization")
    organization_id: int | None = None
    status: Status | None = None


class FindDeals(Lookup):
    search: str | None = Field(
        default=None, description="Part of its name, its organization or its main contact"
    )
    organization_id: int | None = None
    contact_id: int | None = Field(default=None, description="The deal's main contact")
    stage: Stage | None = None
    open_only: bool | None = Field(default=None, description="Leave out Won and Lost")
    late_only: bool | None = Field(default=None, description="Open, with a close date before today")
    closing_from: date | None = Field(default=None, description="First close date, YYYY-MM-DD")
    closing_to: date | None = Field(default=None, description="Last close date, YYYY-MM-DD")
    sort: Literal["value", "close_date"] | None = Field(
        default=None, description="Highest value first, or soonest close date first"
    )


class GetRecord(Lookup):
    kind: RecordKind
    id: int


class FindFollowUps(Lookup):
    state: Literal["overdue", "upcoming"]


class GetDashboard(Lookup):
    pass


class Clock(BaseModel):
    today: date
    now: datetime
    # Added to stored times, which are in UTC, to give the person's own time.
    offset: timedelta


def clock(today: date, now: datetime, utc_now: datetime) -> Clock:
    quarters = round((now.replace(tzinfo=None) - utc_now) / timedelta(minutes=15))
    return Clock(today=today, now=now, offset=quarters * timedelta(minutes=15))


def _matches(search: str | None, *texts: str | None) -> bool:
    if not search:
        return True
    text = " ".join(part for part in texts if part).casefold()
    return all(word in text for word in search.casefold().split())


def _short(value: Any) -> Any:
    if isinstance(value, str) and len(value) > MAX_TEXT:
        return value[:MAX_TEXT] + CUT_SHORT
    return value


def _pick(row: Row, *names: str) -> Row:
    return {name: _short(row[name]) for name in names if row.get(name) not in (None, "")}


def _organization(row: Row) -> Row:
    names = ("id", "name", "website", "industry", "notes", "contact_count", "open_deal_count", "open_value")
    return {"kind": "organization", **_pick(row, *names)}


def _contact(row: Row) -> Row:
    names = ("id", "name", "email", "phone", "job_title", "status", "organization_id", "organization_name")
    return {"kind": "contact", **_pick(row, *names)}


def _deal(row: Row) -> Row:
    names = (
        *("id", "name", "stage", "value", "probability", "expected", "close_date", "late"),
        *("organization_id", "organization_name", "contact_id", "contact_name"),
    )
    return {"kind": "deal", **_pick(row, *names)}


def _activity(row: Row, at: Clock) -> Row:
    local = datetime.fromisoformat(row["occurred_at"].removesuffix("Z")) + at.offset
    shown = _pick(row, "id", "type", "description", "follow_up_date", "created_by")
    if row["follow_up_date"]:
        shown["done"] = row["done"]
    record = _pick(row["record"], "kind", "id", "name", "organization_name")
    return {**shown, "occurred_at": local.isoformat(timespec="minutes"), "record": record}


def _some(name: str, rows: list[Row], **totals: Any) -> Row:
    """At most 25 rows, with the full count and totals worked out here (C6)."""
    found: Row = {"count": len(rows), **totals, name: rows[:MAX_ROWS]}
    if len(rows) > MAX_ROWS:
        found["note"] = f"Only the first {MAX_ROWS} of {len(rows)} are listed. Say so in the answer."
    return found


def _find_organizations(conn: Connection, args: FindOrganizations, _at: Clock) -> Row:
    rows = [r for r in list_organizations(conn) if _matches(args.search, r["name"], r["industry"])]
    return _some("organizations", [_organization(r) for r in rows])


def _find_contacts(conn: Connection, args: FindContacts, _at: Clock) -> Row:
    rows = [
        r
        for r in list_contacts(conn)
        if _matches(args.search, r["name"], r["email"], r["organization_name"])
        and args.organization_id in (None, r["organization_id"])
        and args.status in (None, r["status"])
    ]
    return _some("contacts", [_contact(r) for r in rows])


def _closes_within(row: Row, first: date | None, last: date | None) -> bool:
    if first is None and last is None:
        return True
    if not row["close_date"]:
        return False
    closes = date.fromisoformat(row["close_date"])
    return (first is None or closes >= first) and (last is None or closes <= last)


def _is_wanted(row: Row, args: FindDeals) -> bool:
    return (
        _matches(args.search, row["name"], row["organization_name"], row["contact_name"])
        and args.organization_id in (None, row["organization_id"])
        and args.contact_id in (None, row["contact_id"])
        and args.stage in (None, row["stage"])
        and (not args.open_only or is_open(row["stage"]))
        and (not args.late_only or row["late"])
        and _closes_within(row, args.closing_from, args.closing_to)
    )


def _deal_totals(rows: list[Row]) -> Row:
    open_rows = [r for r in rows if is_open(r["stage"])]
    return {
        "total_value": sum(r["value"] for r in rows),
        "open_count": len(open_rows),
        "open_value": sum(r["value"] for r in open_rows),
        "expected_revenue": sum(r["expected"] for r in open_rows),  # R3: open deals only
    }


def _find_deals(conn: Connection, args: FindDeals, at: Clock) -> Row:
    rows = [r for r in list_deals(conn, at.today) if _is_wanted(r, args)]
    if args.sort == "value":
        rows.sort(key=lambda r: -r["value"])
    elif args.sort == "close_date":
        rows.sort(key=lambda r: r["close_date"] or "9999")
    return _some("deals", [_deal(r) for r in rows], **_deal_totals(rows))


def _get_record(conn: Connection, args: GetRecord, at: Clock) -> Row:
    if args.kind == "organization":
        org = get_organization(conn, args.id, at.today)
        return {
            # Its notes in full, so they can be added to without losing any.
            "organization": {**_organization(org), **({"notes": org["notes"]} if org["notes"] else {})},
            "contacts": _some("listed", [_contact(r) for r in org["contacts"]]),
            "deals": _some("listed", [_deal(r) for r in org["deals"]], **_deal_totals(org["deals"])),
        }
    if args.kind == "contact":
        contact = get_contact(conn, args.id, at.today)
        timeline = [_activity(r, at) for r in contact_timeline(conn, args.id)]
        return {
            "contact": _contact(contact),
            "deals": _some("listed", [_deal(r) for r in contact["deals"]], **_deal_totals(contact["deals"])),
            "activities": _some("newest_first", timeline),
        }
    deal = _deal(get_row(conn, args.id, at.today))
    timeline = [_activity(r, at) for r in deal_timeline(conn, args.id)]
    return {"deal": deal, "activities": _some("newest_first", timeline)}


def _find_follow_ups(conn: Connection, args: FindFollowUps, at: Clock) -> Row:
    rows = build_dashboard(conn, at.today)["follow_ups"][args.state]
    return _some("follow_ups", [_activity(r, at) for r in rows])


def _get_dashboard(conn: Connection, _args: GetDashboard, at: Clock) -> Row:
    board = build_dashboard(conn, at.today)
    recent = [_activity(r, at) for r in board["recent_activity"]]
    shown = ("key_figures", "series", "totals_12_months", "funnel")
    return {**{name: board[name] for name in shown}, "recent_activity": recent}


Run = Callable[[Connection, Any, Clock], Row]

LOOKUPS: dict[str, tuple[type[Lookup], Run, str]] = {
    "find_organizations": (
        FindOrganizations,
        _find_organizations,
        "Find organizations, with their count.",
    ),
    "find_contacts": (FindContacts, _find_contacts, "Find contacts, with their count."),
    "find_deals": (FindDeals, _find_deals, "Find deals, with their count and total values."),
    "get_record": (
        GetRecord,
        _get_record,
        "Everything about one record: an organization's contacts and deals, or a contact's or deal's "
        "timeline. Needs its id.",
    ),
    "find_follow_ups": (FindFollowUps, _find_follow_ups, "Follow-ups that are overdue or upcoming."),
    "get_dashboard": (
        GetDashboard,
        _get_dashboard,
        "The dashboard's figures: revenue won, deals won and lost by month, open value by stage, "
        "and recent activity.",
    ),
}


def records_in(found: Any) -> list[Row]:
    """Every record in a lookup's result, for the links under an answer (C7)."""
    if isinstance(found, list):
        return [record for item in found for record in records_in(item)]
    if not isinstance(found, dict):
        return []
    nested = [record for value in found.values() for record in records_in(value)]
    if not {"kind", "id", "name"} <= set(found):
        return nested
    return [{key: found[key] for key in ("kind", "id", "name")}, *nested]
