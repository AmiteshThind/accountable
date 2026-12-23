"""Builds the sample data relative to "today", from a fixed random seed (S1–S4, Decision 10).

`generate()` is pure: the same `today` and `now` always give the same data. `seed()`
empties the database and loads the data in the caller's transaction.
"""

import calendar
import random
import re
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, delete, func, insert, select

from backend.core.clock import utc_now
from backend.core.db import POSTGRES_SCHEMA, is_postgres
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
    builder = _Builder(today, now)
    # The order matters: every step draws from the same random sequence.
    builder.add_organizations()
    builder.add_contacts()
    builder.add_deals()
    builder.add_stage_changes()
    builder.add_follow_ups()
    builder.add_recent_activities()
    builder.add_older_activities()
    return builder.data


class _Builder:
    def __init__(self, today: date, now: datetime) -> None:
        self.today = today
        self.now = now
        self.rng = random.Random(RANDOM_SEED)
        self.data = Dataset()
        self.contacts_by_org: dict[int, list[int]] = {}
        self.deal_names: list[str] = []
        self.positions: dict[str, float] = dict.fromkeys(STAGES, 0.0)
        self.open_deals: list[dict[str, Any]] = []

    def at(self, day: date, hour: int, minute: int = 0) -> datetime:
        stamp = datetime.combine(day, time(hour, minute))
        return min(stamp, self.now - timedelta(minutes=5))

    def created(self, days_ago: int) -> datetime:
        return self.now - timedelta(days=days_ago)

    def add_organizations(self) -> None:
        for i, (name, industry, website, notes) in enumerate(sd.ORGANIZATIONS, start=1):
            stamp = self.created(400 - i * 7)
            self.data.organizations.append(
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

    def add_contacts(self) -> None:
        """Three at each organization, at every status."""
        rng = self.rng
        statuses = ["lead"] * 18 + ["qualified"] * 12 + ["customer"] * 15
        rng.shuffle(statuses)
        for i in range(45):
            org = self.data.organizations[i // 3]
            first, last = sd.FIRST_NAMES[i], sd.LAST_NAMES[(i * 7) % len(sd.LAST_NAMES)]
            stamp = self.created(380 - i * 5)
            contact_id = i + 1
            self.data.contacts.append(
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
            self.contacts_by_org.setdefault(org["id"], []).append(contact_id)

    def add_deal(self, stage: Stage, close_date: date | None) -> dict[str, Any]:
        rng = self.rng
        deal_id = len(self.data.deals) + 1
        org_id = rng.randrange(1, len(self.data.organizations) + 1)
        contact_id = rng.choice(self.contacts_by_org[org_id]) if rng.random() < 0.85 else None
        self.positions[stage] += 1024.0
        stamp = self.created(rng.randrange(10, 200))
        deal = {
            "id": deal_id,
            "name": self.deal_names[(deal_id - 1) % len(self.deal_names)],
            "organization_id": org_id,
            "contact_id": contact_id,
            "stage": stage,
            "value": _value(rng),
            "probability": PROBABILITY[stage],
            "probability_manual": False,
            "close_date": close_date,
            "position": self.positions[stage],
            "created_at": stamp,
            "updated_at": stamp,
        }
        self.data.deals.append(deal)
        return deal

    def add_deals(self) -> None:
        rng, today = self.rng, self.today
        self.deal_names = list(sd.DEAL_NAMES)
        rng.shuffle(self.deal_names)

        this_month = today.replace(day=1)
        for offset in range(12):
            month = _add_months(this_month, -offset)
            last_day = today.day if offset == 0 else calendar.monthrange(month.year, month.month)[1]
            closed: tuple[tuple[Stage, int], ...] = (
                ("won", WON_BY_MONTH[offset]),
                ("lost", LOST_BY_MONTH[offset]),
            )
            for stage, count in closed:
                for _ in range(count):
                    self.add_deal(stage, month.replace(day=rng.randint(1, last_day)))

        for stage, count in OPEN_COUNTS.items():
            for i in range(count):
                if (stage, i) in LATE_SLOTS:
                    close = today - timedelta(days=rng.randint(2, 20))
                else:
                    close = today + timedelta(days=rng.randint(1, 120))
                self.add_deal(stage, close)
        # A probability set by hand, as a salesperson would.
        for deal in self.data.deals:
            if deal["stage"] == "proposal":
                deal["probability"], deal["probability_manual"] = 55, True
                break
        self.open_deals = [d for d in self.data.deals if d["stage"] in OPEN_STAGES]

    def add_activity(self, **values: Any) -> None:
        values.setdefault("follow_up_date", None)
        values.setdefault("done", False)
        values.setdefault("from_stage", None)
        values.setdefault("to_stage", None)
        values.setdefault("contact_id", None)
        values.setdefault("deal_id", None)
        values["id"] = len(self.data.activities) + 1
        values["created_at"] = values["updated_at"] = values["occurred_at"]
        self.data.activities.append(values)

    def add_stage_changes(self) -> None:
        rng = self.rng
        previous: dict[str, Stage] = {"won": "negotiation", "lost": "proposal"}
        for deal in self.data.deals:
            stage = deal["stage"]
            if stage in ("won", "lost"):
                from_stage: Stage = rng.choice(["negotiation", previous[stage]])
                occurred_at = self.at(deal["close_date"], rng.randint(9, 17), rng.randint(0, 59))
            elif stage in ("proposal", "negotiation"):
                from_stage = OPEN_STAGES[OPEN_STAGES.index(stage) - 1]
                occurred_at = self.now - timedelta(days=rng.randint(3, 40), hours=rng.randint(0, 8))
            else:
                continue
            self.add_activity(
                type="stage_change",
                deal_id=deal["id"],
                description=stage_change_text(from_stage, stage),
                occurred_at=occurred_at,
                from_stage=from_stage,
                to_stage=stage,
            )

    def pick_record(self) -> dict[str, int]:
        if self.rng.random() < 0.6:
            return {"deal_id": self.rng.choice(self.open_deals)["id"]}
        return {"contact_id": self.rng.randrange(1, len(self.data.contacts) + 1)}

    def add_follow_ups(self) -> None:
        """Overdue, upcoming (today to 14 days), later, and done ones."""
        rng, today, now = self.rng, self.today, self.now
        follow_up_offsets = [-1, -3, -5, -9, 0, 1, 2, 4, 6, 9, 12, 14, 20, 31, 45]
        done_offsets = [-2, -6, -11, -15, -24, -30]
        tasks = iter(sd.FOLLOW_UP_TASKS)
        for offset in follow_up_offsets:
            self.add_activity(
                type=rng.choice(["note", "call", "email"]),
                description=next(tasks),
                occurred_at=now - timedelta(days=rng.randint(1, 10), hours=rng.randint(0, 6)),
                follow_up_date=today + timedelta(days=offset),
                **self.pick_record(),
            )
        for offset in done_offsets:
            self.add_activity(
                type=rng.choice(["note", "call", "email"]),
                description=next(tasks),
                occurred_at=now - timedelta(days=-offset + rng.randint(3, 10)),
                follow_up_date=today + timedelta(days=offset),
                done=True,
                **self.pick_record(),
            )

    def add_logged_activity(self, occurred_at: datetime) -> None:
        kind = self.rng.choice(["note", "call", "email"])
        self.add_activity(
            type=kind,
            description=self.rng.choice({"note": sd.NOTES, "call": sd.CALLS, "email": sd.EMAILS}[kind]),
            occurred_at=occurred_at,
            **self.pick_record(),
        )

    def add_recent_activities(self) -> None:
        """Minutes and hours ago, so the dashboard feels alive."""
        for minutes in (12, 65, 130, 190, 26 * 60, 30 * 60):
            self.add_logged_activity(self.now - timedelta(minutes=minutes))

    def add_older_activities(self) -> None:
        while len(self.data.activities) < TOTAL_ACTIVITIES:
            rng = self.rng
            kind = rng.choice(["note", "call", "email"])
            self.add_activity(
                type=kind,
                description=rng.choice({"note": sd.NOTES, "call": sd.CALLS, "email": sd.EMAILS}[kind]),
                occurred_at=self.now - timedelta(days=rng.randint(2, 120), hours=rng.randint(0, 10)),
                **self.pick_record(),
            )


def load(conn: Connection, data: Dataset) -> None:
    conn.execute(delete(activities))
    conn.execute(delete(deals))
    conn.execute(delete(contacts))
    conn.execute(delete(organizations))
    conn.execute(insert(organizations), data.organizations)
    conn.execute(insert(contacts), data.contacts)
    conn.execute(insert(deals), data.deals)
    conn.execute(insert(activities), data.activities)
    if is_postgres(conn):
        # The rows bring their own IDs, which Postgres doesn't count. Without this the next record
        # added would get ID 1 again and fail.
        for table in (organizations, contacts, deals, activities):
            counter = func.pg_get_serial_sequence(f"{POSTGRES_SCHEMA}.{table.name}", "id")
            conn.execute(select(func.setval(counter, select(func.max(table.c.id)).scalar_subquery())))


def seed(conn: Connection, today: date, now: datetime | None = None) -> Dataset:
    data = generate(today, now or utc_now())
    load(conn, data)
    return data
