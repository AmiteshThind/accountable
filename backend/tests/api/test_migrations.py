"""Migrations on a new database and on older ones that already hold data."""

import re
from collections.abc import Iterator
from datetime import datetime
from io import StringIO
from pathlib import Path
from typing import Any

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from sqlalchemy import Engine, MetaData, Table, insert, inspect, select

from backend import app as app_module
from backend import migrations
from backend.app import create_app
from backend.core.config import Settings
from backend.core.db import make_engine, migration_conn
from backend.core.schema import metadata
from backend.migrations import migrate
from backend.tests.conftest import make_settings, signed_in, sqlite_url

FIRST_REVISION = "0001"

ADDED = datetime(2026, 11, 2, 9, 30)
CHANGED = datetime(2026, 12, 1, 14, 0)
STAMPS = {"created_at": ADDED, "updated_at": CHANGED}

# The rows as the first version of the tables held them, in an order that satisfies the foreign keys.
OLD_ROWS: dict[str, dict[str, Any]] = {
    "organizations": {"id": 7, "name": "Acme Ltd", "industry": "Tools", **STAMPS},
    "contacts": {"id": 8, "name": "Pat Doe", "organization_id": 7, "status": "customer", **STAMPS},
    "deals": {
        "id": 9,
        "name": "Big deal",
        "organization_id": 7,
        "contact_id": 8,
        "stage": "proposal",
        "value": 12_500,
        "probability": 55,
        "probability_manual": True,
        "position": -1024.0,
        **STAMPS,
    },
    "activities": {
        "id": 10,
        "type": "call",
        "deal_id": 9,
        "description": "Talked it through",
        "occurred_at": ADDED,
        "done": True,
        "created_at": ADDED,
    },
}


@pytest.fixture
def new_engine(tmp_path: Path) -> Iterator[Engine]:
    engine = make_engine(sqlite_url(tmp_path / "accountable.db"))
    yield engine
    engine.dispose()


@pytest.fixture
def old_engine(new_engine: Engine) -> Engine:
    """A database at the first revision, with one record of each kind."""
    with migration_conn(new_engine) as conn:
        migrate(conn, FIRST_REVISION)
        for name, row in OLD_ROWS.items():
            conn.execute(insert(Table(name, MetaData(), autoload_with=conn)).values(row))
    return new_engine


def settings_for(engine: Engine) -> Settings:
    return make_settings(Path(str(engine.url.database)))


def read_all(engine: Engine) -> dict[str, dict[str, Any]]:
    """The only row of each kind."""
    with engine.connect() as conn:
        return {name: dict(conn.execute(select(metadata.tables[name])).mappings().one()) for name in OLD_ROWS}


def tables(engine: Engine) -> set[str]:
    return set(inspect(engine).get_table_names())


def test_a_new_database_gets_every_table(new_engine: Engine) -> None:
    with migration_conn(new_engine) as conn:
        assert migrate(conn) is True
    assert tables(new_engine) == {*metadata.tables, "alembic_version"}


@pytest.mark.parametrize("starting_from", ["new_engine", "old_engine"])
def test_migrated_tables_match_the_schema(
    starting_from: str, request: pytest.FixtureRequest, tmp_path: Path
) -> None:
    migrated: Engine = request.getfixturevalue(starting_from)
    with migration_conn(migrated) as conn:
        migrate(conn)
    with migrated.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), metadata) == []

    # Alembic doesn't compare checks or defaults, so compare those with tables made from the schema.
    expected = make_engine(sqlite_url(tmp_path / "expected.db"))
    metadata.create_all(expected)
    for name in metadata.tables:
        assert details(migrated, name) == details(expected, name)
    expected.dispose()


def details(engine: Engine, name: str) -> dict[str, Any]:
    inspector = inspect(engine)
    return {
        "checks": sorted((c["name"], c["sqltext"]) for c in inspector.get_check_constraints(name)),
        "defaults": {c["name"]: c["default"] for c in inspector.get_columns(name)},
        "deletes": {
            tuple(key["constrained_columns"]): key["options"] for key in inspector.get_foreign_keys(name)
        },
    }


def test_older_rows_survive(old_engine: Engine) -> None:
    with migration_conn(old_engine) as conn:
        assert migrate(conn) is False
    after = read_all(old_engine)
    for name, before in OLD_ROWS.items():
        assert before.items() <= after[name].items()
        assert after[name]["created_by"] is None
        assert after[name]["updated_by"] is None
    assert after["activities"]["updated_at"] == ADDED


def test_deleting_still_cascades_after_a_migration(old_engine: Engine) -> None:
    app = create_app(settings_for(old_engine))
    with signed_in(app) as client:
        assert client.delete("/api/organizations/7").status_code == 204
    app.state.engine.dispose()
    with old_engine.connect() as conn:
        for name in OLD_ROWS:
            assert conn.execute(select(metadata.tables[name])).all() == []


def test_migrating_twice_changes_nothing(old_engine: Engine) -> None:
    with migration_conn(old_engine) as conn:
        migrate(conn)
    before = read_all(old_engine)
    with migration_conn(old_engine) as conn:
        assert migrate(conn) is False
    assert read_all(old_engine) == before


def test_a_failed_migration_is_undone(old_engine: Engine) -> None:
    before = tables(old_engine)
    with pytest.raises(RuntimeError), migration_conn(old_engine) as conn:
        migrate(conn)
        raise RuntimeError("the power went out")
    assert tables(old_engine) == before
    assert "created_by" not in {c["name"] for c in inspect(old_engine).get_columns("deals")}

    with migration_conn(old_engine) as conn:
        migrate(conn)
    assert OLD_ROWS["deals"].items() <= read_all(old_engine)["deals"].items()


def test_a_first_start_that_fails_is_tried_again_in_full(
    new_engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Otherwise the tables would exist without the sample data, and it would never load (S5)."""

    def broken_seed(*_args: Any) -> None:
        raise RuntimeError("the power went out")

    with monkeypatch.context() as patched:
        patched.setattr(app_module, "seed", broken_seed)
        with pytest.raises(RuntimeError):
            create_app(settings_for(new_engine))
    assert tables(new_engine) == set()

    app = create_app(settings_for(new_engine))
    with signed_in(app) as client:
        assert len(client.get("/api/organizations").json()) == 15
    app.state.engine.dispose()


def test_the_sample_data_never_comes_back(new_engine: Engine) -> None:
    """Decision 21: a team that has cleared everything out stays cleared out."""
    settings = settings_for(new_engine)
    first = create_app(settings)
    with signed_in(first) as client:
        for organization in client.get("/api/organizations").json():
            client.delete(f"/api/organizations/{organization['id']}")
    first.state.engine.dispose()
    again = create_app(settings)
    with signed_in(again) as client:
        assert client.get("/api/organizations").json() == []
    again.state.engine.dispose()


def test_the_sample_data_has_no_author(new_engine: Engine) -> None:
    app = create_app(settings_for(new_engine))
    app.state.engine.dispose()
    with new_engine.connect() as conn:
        for name in OLD_ROWS:
            rows = conn.execute(select(metadata.tables[name])).mappings().all()
            assert rows
            assert all(row["created_by"] is None and row["updated_by"] is None for row in rows)


def test_every_table_gets_row_security_on_postgres() -> None:
    """Reads the SQL the migrations would run on Postgres, so it covers tables added later too."""
    sql = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": sql}
    )
    scripts = ScriptDirectory(str(Path(migrations.__file__).parent))
    with Operations.context(context):
        for script in reversed(list(scripts.walk_revisions())):
            script.module.upgrade()
    created = set(re.findall(r"CREATE TABLE (\w+)", sql.getvalue()))
    protected = set(re.findall(r"ALTER TABLE accountable\.(\w+) ENABLE ROW LEVEL SECURITY", sql.getvalue()))
    assert "deals" in created
    assert protected == created | {"alembic_version"}
