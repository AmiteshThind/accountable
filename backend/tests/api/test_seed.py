from datetime import date, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import Engine, func, select

from backend.app import create_app
from backend.core.config import SettingsError
from backend.core.db import make_engine
from backend.core.schema import organizations
from backend.domain.followups import follow_up_state
from backend.domain.stages import OPEN_STAGES, STAGES
from backend.features.dashboard.service import last_12_months
from backend.seed.__main__ import reset
from backend.seed.generate import generate, seed
from backend.tests.conftest import make_settings, signed_in, sqlite_url

TODAY = date(2026, 12, 21)
NOW = datetime(2026, 12, 21, 15, 30)


@pytest.fixture(scope="module")
def data():
    return generate(TODAY, NOW)


def test_s1_sizes_and_variety(data) -> None:
    assert 13 <= len(data.organizations) <= 17
    assert len({o["industry"] for o in data.organizations}) >= 6
    assert len(data.contacts) == 45
    assert {c["status"] for c in data.contacts} == {"lead", "qualified", "customer"}
    assert len(data.deals) == 60
    assert {d["stage"] for d in data.deals} == set(STAGES)
    assert len(data.activities) == 150
    assert {a["type"] for a in data.activities} == {"note", "call", "email", "stage_change"}


def test_s2_won_and_lost_every_month_and_open_deals_ahead(data) -> None:
    months = {m.isoformat()[:7] for m in last_12_months(TODAY)}
    for stage in ("won", "lost"):
        covered = {d["close_date"].isoformat()[:7] for d in data.deals if d["stage"] == stage}
        assert months <= covered
    assert all(d["close_date"] <= TODAY for d in data.deals if d["stage"] in ("won", "lost"))
    open_deals = [d for d in data.deals if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) >= 3
    ahead = [d for d in open_deals if d["close_date"] >= TODAY]
    assert max(d["close_date"] for d in ahead) <= TODAY + timedelta(days=125)
    months_ahead = {d["close_date"].isoformat()[:7] for d in ahead}
    assert len(months_ahead) >= 4


def test_s3_follow_ups(data) -> None:
    states = [follow_up_state(a["follow_up_date"], a["done"], TODAY) for a in data.activities]
    assert states.count("overdue") >= 3
    assert states.count("upcoming") >= 5
    assert any(a["done"] and a["follow_up_date"] for a in data.activities)


def test_s4_realistic_values_and_dates(data) -> None:
    assert all(2_000 <= d["value"] <= 250_000 for d in data.deals)
    assert all(a["occurred_at"] <= NOW for a in data.activities)
    assert all(d["probability"] in range(101) for d in data.deals)
    assert all(c["email"].count("@") == 1 for c in data.contacts)
    assert all(o["website"].startswith("https://") for o in data.organizations)
    contact_orgs = {c["id"]: c["organization_id"] for c in data.contacts}
    assert all(
        d["contact_id"] is None or contact_orgs[d["contact_id"]] == d["organization_id"] for d in data.deals
    )


def test_same_today_gives_the_same_data() -> None:
    assert generate(TODAY, NOW) == generate(TODAY, NOW)
    later = generate(TODAY + timedelta(days=40), NOW + timedelta(days=40))
    assert [d["name"] for d in later.deals] == [d["name"] for d in generate(TODAY, NOW).deals]


def test_works_on_awkward_days() -> None:
    for day in (date(2027, 1, 1), date(2028, 2, 29), date(2027, 3, 31)):
        stamp = datetime.combine(day, datetime.min.time()) + timedelta(hours=1)
        data = generate(day, stamp)
        assert all(d["close_date"] <= day for d in data.deals if d["stage"] in ("won", "lost"))


def test_seeding_again_resets_the_data(engine: Engine) -> None:
    with engine.begin() as conn:
        seed(conn, TODAY, NOW)
    with engine.begin() as conn:
        conn.execute(organizations.delete().where(organizations.c.id == 1))
        conn.execute(organizations.update().where(organizations.c.id == 2).values(name="Changed"))
    with engine.begin() as conn:
        seed(conn, TODAY, NOW)
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == 15
        assert (
            conn.execute(select(organizations.c.name).where(organizations.c.id == 2)).scalar()
            == "Ridgeway Transport"
        )


def test_first_start_seeds_only_a_new_database(tmp_path: Path) -> None:
    settings = make_settings(tmp_path / "fresh.db")
    first = create_app(settings)
    with signed_in(first) as client:
        assert len(client.get("/api/organizations").json()) == 15
        org_id = client.get("/api/organizations").json()[0]["id"]
        client.delete(f"/api/organizations/{org_id}")
    first.state.engine.dispose()
    again = create_app(settings)
    with signed_in(again) as client:
        assert len(client.get("/api/organizations").json()) == 14
    again.state.engine.dispose()


def test_the_seed_passes_the_apis_own_rules(api) -> None:
    """Every seeded record can be read back and its dashboard adds up."""
    with api.client.app.state.engine.begin() as conn:
        seed(conn, TODAY, NOW)
    dashboard = api.get("/api/dashboard").json()
    assert all(m["won"] > 0 and m["lost"] > 0 for m in dashboard["series"])
    assert dashboard["key_figures"]["overdue_follow_ups"] >= 3
    assert len(dashboard["follow_ups"]["upcoming"]) >= 5
    assert len(dashboard["recent_activity"]) == 8


def test_the_command_resets_a_local_database(tmp_path: Path) -> None:
    engine = make_engine(sqlite_url(tmp_path / "local.db"))
    assert "15 organizations, 45 contacts, 60 deals and 150 activities" in reset(engine, [])
    engine.dispose()


def test_the_command_refuses_shared_data_before_connecting() -> None:
    """The guard in conftest fails any test that connects to Postgres."""
    engine = make_engine("postgresql://someone:hunter2@db.example:5432/postgres")
    with pytest.raises(SettingsError, match="nothing was changed") as refusal:
        reset(engine, [])
    assert "postgres at db.example" in str(refusal.value)
    assert "hunter2" not in str(refusal.value)
    with pytest.raises(AssertionError, match="tried to connect to Postgres"):
        reset(engine, ["--delete-shared-data"])
