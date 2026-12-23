from datetime import datetime

import pytest
from sqlalchemy import Engine, insert, inspect, text
from sqlalchemy.exc import IntegrityError

from backend.core.schema import activities, deals, organizations

NOW = datetime(2026, 12, 21, 12, 0)


def test_tables_and_indexes_are_created(engine: Engine) -> None:
    inspector = inspect(engine)
    assert set(inspector.get_table_names()) >= {"organizations", "contacts", "deals", "activities"}
    deal_indexes = {tuple(i["column_names"]) for i in inspector.get_indexes("deals")}
    assert ("stage", "position") in deal_indexes
    assert ("organization_id",) in deal_indexes
    assert ("contact_id",) in deal_indexes
    activity_indexes = {tuple(i["column_names"]) for i in inspector.get_indexes("activities")}
    assert ("follow_up_date", "done") in activity_indexes
    assert ("deal_id",) in activity_indexes
    assert ("contact_id",) in activity_indexes


def test_foreign_keys_are_on_for_every_connection(engine: Engine) -> None:
    for _ in range(3):
        with engine.connect() as conn:
            # Reading the pragma is the only way to check it; this is a test, not app code.
            assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def _org(conn) -> int:
    return conn.execute(
        insert(organizations).values(name="A", created_at=NOW, updated_at=NOW)
    ).inserted_primary_key[0]


def _deal(conn, org_id: int, **values) -> int:
    base = {
        "name": "D",
        "organization_id": org_id,
        "stage": "new",
        "value": 0,
        "probability": 10,
        "probability_manual": False,
        "position": 0,
        "created_at": NOW,
        "updated_at": NOW,
    }
    return conn.execute(insert(deals).values(**{**base, **values})).inserted_primary_key[0]


def test_unknown_foreign_key_is_refused(engine: Engine) -> None:
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _deal(conn, org_id=999)


@pytest.mark.parametrize(
    "values", [{"value": -1}, {"probability": 101}, {"probability": -1}, {"stage": "maybe"}]
)
def test_deal_checks_hold(engine: Engine, values: dict) -> None:
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _deal(conn, _org(conn), **values)


def test_activity_needs_exactly_one_record(engine: Engine) -> None:
    with engine.begin() as conn:
        org_id = _org(conn)
        deal_id = _deal(conn, org_id)
    base = {"type": "note", "description": "x", "occurred_at": NOW, "done": False}
    base |= {"created_at": NOW, "updated_at": NOW}
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(activities).values(**base))
    with engine.begin() as conn:
        conn.execute(insert(activities).values(**base, deal_id=deal_id))
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(activities).values(**{**base, "type": "meeting"}, deal_id=deal_id))
