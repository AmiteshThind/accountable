"""Builds the sample data relative to "today", from a fixed random seed (S1–S4, Decision 10).

`generate()` is pure: the same `today` and `now` always give the same data. `seed_database()`
empties the database and loads the data in one transaction.
"""

import calendar
import random
import re
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Engine, delete, insert

from backend.core.clock import utc_now
from backend.core.schema import activities, contacts, deals, organizations
from backend.domain.deals import stage_change_text
from backend.domain.stages import OPEN_STAGES, PROBABILITY, STAGES, Stage
from backend.seed import sample_data as sd

RANDOM_SEED = 7

OPEN_COUNTS: dict[Stage, int] = {"new": 8, "qualified": 6, "proposal": 5, "negotiation": 5}
# Won and lost deals closed in each of the last 12 months, newest first. They vary so the
# dashboard's trend chart has a shape, and every month has at least one of each (S2).
WON_BY_MONTH = (3, 2, 2, 1, 2, 2, 3, 1, 1, 2, 1, 2)
LOST_BY_MONTH = (1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1)
# Which open deals run late: (stage, index within the stage).
LATE_SLOTS = {("new", 3), ("qualified", 1), ("proposal", 2), ("negotiation", 0)}
TOTAL_ACTIVITIES = 150


@dataclass
class Dataset:
    organizations: list[dict[str, Any]] = field(default_factory=list)
    contacts: list[dict[str, Any]] = field(default_factory=list)
    deals: list[dict[str, Any]] = field(default_factory=list)
    activities: list[dict[str, Any]] = field(default_factory=list)


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + (day.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def _value(rng: random.Random) -> int:
    band = rng.random()
    if band < 0.45:
        low, high = 2_000, 30_000
    elif band < 0.85:
        low, high = 30_000, 100_000
    else:
        low, high = 100_000, 250_000
    return rng.randrange(low, high + 1, 500)


def _domain(website: str) -> str:
    return website.split("/", 1)[0]


def _ascii(text: str) -> str:
    table = str.maketrans("áàâäãéèêëíìîïóòôöõúùûüñç", "aaaaaeeeeiiiiooooouuuunc")
    return re.sub(r"[^a-z]", "", text.lower().translate(table))


def generate(today: date, now: datetime) -> Dataset:
    """`now` is a UTC timestamp without a time zone, as the database stores them."""
    rng = random.Random(RANDOM_SEED)
    data = Dataset()

    def at(day: date, hour: int, minute: int = 0) -> datetime:
        stamp = datetime.combine(day, time(hour, minute))
        return min(stamp, now - timedelta(minutes=5))

    def created(days_ago: int) -> datetime:
        return now - timedelta(days=days_ago)

    # Organizations
    for i, (name, industry, website, notes) in enumerate(sd.ORGANIZATIONS, start=1):
        stamp = created(400 - i * 7)
        data.organizations.append(
            {
                "id": i,
                "name": name,
                "industry": industry,
                "website": f"https://{website}",
                "notes": notes,
                "created_at": stamp,
                "updated_at": stamp,
            }
        )

    # Contacts: three at each organization, at every status.
    statuses = ["lead"] * 18 + ["qualified"] * 12 + ["customer"] * 15
    rng.shuffle(statuses)
    contacts_by_org: dict[int, list[int]] = {}
    for i in range(45):
        org = data.organizations[i // 3]
        first, last = sd.FIRST_NAMES[i], sd.LAST_NAMES[(i * 7) % len(sd.LAST_NAMES)]
        stamp = created(380 - i * 5)
        contact_id = i + 1
        data.contacts.append(
            {
                "id": contact_id,
                "name": f"{first} {last}",
                "email": f"{_ascii(first)}.{_ascii(last)}@{_domain(org['website'].removeprefix('https://'))}",
                "phone": f"(555) {rng.randrange(200, 999)}-{rng.randrange(1000, 9999)}",
                "job_title": sd.JOB_TITLES[(i * 4) % len(sd.JOB_TITLES)],
                "organization_id": org["id"],
                "status": statuses[i],
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
        contacts_by_org.setdefault(org["id"], []).append(contact_id)

    # Deals
    names = list(sd.DEAL_NAMES)
    rng.shuffle(names)
    positions: dict[str, float] = dict.fromkeys(STAGES, 0.0)

    def add_deal(stage: Stage, close_date: date | None) -> dict[str, Any]:
        deal_id = len(data.deals) + 1
        org_id = rng.randrange(1, len(data.organizations) + 1)
        contact_id = rng.choice(contacts_by_org[org_id]) if rng.random() < 0.85 else None
        positions[stage] += 1024.0
        stamp = created(rng.randrange(10, 200))
        deal = {
            "id": deal_id,
            "name": names[(deal_id - 1) % len(names)],
            "organization_id": org_id,
            "contact_id": contact_id,
            "stage": stage,
            "value": _value(rng),
            "probability": PROBABILITY[stage],
            "probability_manual": False,
            "close_date": close_date,
            "position": positions[stage],
            "created_at": stamp,
            "updated_at": stamp,
        }
        data.deals.append(deal)
        return deal

    this_month = today.replace(day=1)
    for offset in range(12):
        month = _add_months(this_month, -offset)
        last_day = today.day if offset == 0 else calendar.monthrange(month.year, month.month)[1]
        for stage, count in (("won", WON_BY_MONTH[offset]), ("lost", LOST_BY_MONTH[offset])):
            for _ in range(count):
                add_deal(stage, month.replace(day=rng.randint(1, last_day)))  # type: ignore[arg-type]

    for stage, count in OPEN_COUNTS.items():
        for i in range(count):
            if (stage, i) in LATE_SLOTS:
                close = today - timedelta(days=rng.randint(2, 20))
            else:
                close = today + timedelta(days=rng.randint(1, 120))
            add_deal(stage, close)
    # A couple of probabilities set by hand, as a salesperson would.
    for deal in data.deals:
        if deal["stage"] == "proposal":
            deal["probability"], deal["probability_manual"] = 55, True
            break

    # Activities
    def add_activity(**values: Any) -> None:
        values.setdefault("follow_up_date", None)
        values.setdefault("done", False)
        values.setdefault("from_stage", None)
        values.setdefault("to_stage", None)
        values.setdefault("contact_id", None)
        values.setdefault("deal_id", None)
        values["id"] = len(data.activities) + 1
        values["created_at"] = values["occurred_at"]
        data.activities.append(values)

    previous: dict[str, Stage] = {"won": "negotiation", "lost": "proposal"}
    for deal in data.deals:
        stage = deal["stage"]
        if stage in ("won", "lost"):
            from_stage: Stage = rng.choice(["negotiation", previous[stage]])
            add_activity(
                type="stage_change",
                deal_id=deal["id"],
                description=stage_change_text(from_stage, stage),
                occurred_at=at(deal["close_date"], rng.randint(9, 17), rng.randint(0, 59)),
                from_stage=from_stage,
                to_stage=stage,
            )
        elif stage in ("proposal", "negotiation"):
            index = OPEN_STAGES.index(stage)
            from_stage = OPEN_STAGES[index - 1]
            add_activity(
                type="stage_change",
                deal_id=deal["id"],
                description=stage_change_text(from_stage, stage),
                occurred_at=now - timedelta(days=rng.randint(3, 40), hours=rng.randint(0, 8)),
                from_stage=from_stage,
                to_stage=stage,
            )

    open_deals = [d for d in data.deals if d["stage"] in OPEN_STAGES]

    def pick_record() -> dict[str, int]:
        if rng.random() < 0.6:
            return {"deal_id": rng.choice(open_deals)["id"]}
        return {"contact_id": rng.randrange(1, len(data.contacts) + 1)}

    # Follow-ups: overdue, upcoming (today to 14 days), later, and done ones.
    follow_up_offsets = [-1, -3, -5, -9, 0, 1, 2, 4, 6, 9, 12, 14, 20, 31, 45]
    done_offsets = [-2, -6, -11, -15, -24, -30]
    tasks = iter(sd.FOLLOW_UP_TASKS)
    for offset in follow_up_offsets:
        add_activity(
            type=rng.choice(["note", "call", "email"]),
            description=next(tasks),
            occurred_at=now - timedelta(days=rng.randint(1, 10), hours=rng.randint(0, 6)),
            follow_up_date=today + timedelta(days=offset),
            **pick_record(),
        )
    for offset in done_offsets:
        add_activity(
            type=rng.choice(["note", "call", "email"]),
            description=next(tasks),
            occurred_at=now - timedelta(days=-offset + rng.randint(3, 10)),
            follow_up_date=today + timedelta(days=offset),
            done=True,
            **pick_record(),
        )

    # Recent ones, minutes and hours ago, so the dashboard feels alive.
    for minutes in (12, 65, 130, 190, 26 * 60, 30 * 60):
        kind = rng.choice(["note", "call", "email"])
        add_activity(
            type=kind,
            description=rng.choice({"note": sd.NOTES, "call": sd.CALLS, "email": sd.EMAILS}[kind]),
            occurred_at=now - timedelta(minutes=minutes),
            **pick_record(),
        )

    while len(data.activities) < TOTAL_ACTIVITIES:
        kind = rng.choice(["note", "call", "email"])
        add_activity(
            type=kind,
            description=rng.choice({"note": sd.NOTES, "call": sd.CALLS, "email": sd.EMAILS}[kind]),
            occurred_at=now - timedelta(days=rng.randint(2, 120), hours=rng.randint(0, 10)),
            **pick_record(),
        )

    return data


def load(engine: Engine, data: Dataset) -> None:
    with engine.begin() as conn:
        conn.execute(delete(activities))
        conn.execute(delete(deals))
        conn.execute(delete(contacts))
        conn.execute(delete(organizations))
        conn.execute(insert(organizations), data.organizations)
        conn.execute(insert(contacts), data.contacts)
        conn.execute(insert(deals), data.deals)
        conn.execute(insert(activities), data.activities)


def seed_database(engine: Engine, today: date, now: datetime | None = None) -> Dataset:
    data = generate(today, now or utc_now())
    load(engine, data)
    return data
