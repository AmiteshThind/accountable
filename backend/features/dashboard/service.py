"""Every dashboard figure in one reply (H1–H7)."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import BigInteger, Connection, and_, cast, func, select

from backend.core.schema import activities, deals
from backend.domain.followups import follow_up_state, upcoming_until
from backend.domain.stages import LABELS, OPEN_STAGES
from backend.features.activities.service import activity_rows

RECENT_LIMIT = 8


def _month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + (day.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def last_12_months(today: date) -> list[date]:
    this_month = today.replace(day=1)
    return [_add_months(this_month, -offset) for offset in range(11, -1, -1)]


def _change_percent(now: int, before: int) -> float | None:
    if before == 0:
        return None
    return round((now - before) / before * 100, 1)


def build_dashboard(conn: Connection, today: date) -> dict[str, Any]:
    months = last_12_months(today)
    first = months[0]
    after_this_month = _add_months(months[-1], 1)
    last_month = _add_months(months[-1], -1)

    series: dict[str, dict[str, Any]] = {
        _month_key(m): {"month": _month_key(m), "revenue_won": 0, "won": 0, "lost": 0} for m in months
    }
    last_month_revenue = 0
    closed = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.close_date).where(
            deals.c.stage.in_(("won", "lost")),
            deals.c.close_date >= first,
            deals.c.close_date < after_this_month,
        )
    )
    for stage, value, close_date in closed:
        key = _month_key(close_date)
        if close_date.replace(day=1) == last_month and stage == "won":
            last_month_revenue += value
        if key not in series:
            continue
        bucket = series[key]
        if stage == "won":
            bucket["revenue_won"] += value
            bucket["won"] += 1
        else:
            bucket["lost"] += 1

    this_month = series[_month_key(months[-1])]

    funnel = []
    open_value = 0
    open_count = 0
    open_expected = 0.0
    totals = {
        stage: (count, value, expected)
        for stage, count, value, expected in conn.execute(
            select(
                deals.c.stage,
                func.count(deals.c.id),
                func.coalesce(func.sum(deals.c.value), 0),
                func.coalesce(func.sum(cast(deals.c.value, BigInteger) * deals.c.probability), 0),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    for stage in OPEN_STAGES:
        count, value, weighted = totals.get(stage, (0, 0, 0))
        expected = int(weighted) / 100  # Postgres adds big numbers up as decimals
        funnel.append(
            {"stage": stage, "label": LABELS[stage], "count": count, "value": value, "expected": expected}
        )
        open_value += value
        open_count += count
        open_expected += expected

    follow_rows = activity_rows(
        conn,
        and_(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= upcoming_until(today),
        ),
    )
    follow_rows.sort(key=lambda a: (a["follow_up_date"], a["id"]))
    overdue = [
        a
        for a in follow_rows
        if follow_up_state(date.fromisoformat(a["follow_up_date"]), False, today) == "overdue"
    ]
    upcoming = [
        a
        for a in follow_rows
        if follow_up_state(date.fromisoformat(a["follow_up_date"]), False, today) == "upcoming"
    ]
    week_end = today + timedelta(days=6)
    due_this_week = sum(1 for a in upcoming if date.fromisoformat(a["follow_up_date"]) <= week_end)

    return {
        "today": today.isoformat(),
        "key_figures": {
            "won_this_month": this_month["revenue_won"],
            "won_last_month": last_month_revenue,
            "won_change_percent": _change_percent(this_month["revenue_won"], last_month_revenue),
            "open_value": open_value,
            "open_count": open_count,
            "expected_revenue": open_expected,
            "deals_won_this_month": this_month["won"],
            "deals_closed_this_month": this_month["won"] + this_month["lost"],
            "overdue_follow_ups": len(overdue),
            "follow_ups_due_this_week": due_this_week,
        },
        "series": list(series.values()),
        "totals_12_months": {
            "revenue_won": sum(m["revenue_won"] for m in series.values()),
            "won": sum(m["won"] for m in series.values()),
            "lost": sum(m["lost"] for m in series.values()),
        },
        "funnel": funnel,
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent_activity": activity_rows(conn, limit=RECENT_LIMIT),
    }
