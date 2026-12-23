import pytest

from backend.core.config import SettingsError
from backend.core.db import make_engine

ADDRESS = "postgresql://someone:hunter2@db.example:5432/postgres"


def options_for(database_url: str, monkeypatch: pytest.MonkeyPatch) -> dict[str, object]:
    """What a connection to this address would ask for, without making one."""
    asked: dict[str, object] = {}

    class Stop(Exception):
        pass

    def connect(*_args: object, **options: object) -> None:
        asked.update(options)
        raise Stop

    engine = make_engine(database_url)
    monkeypatch.setattr(engine.dialect, "connect", connect)
    with pytest.raises(Stop):
        engine.connect()
    return asked


@pytest.mark.parametrize("mode", ["", "?sslmode=disable", "?sslmode=prefer", "?sslmode=require"])
def test_postgres_connections_are_always_encrypted(mode: str, monkeypatch: pytest.MonkeyPatch) -> None:
    assert options_for(ADDRESS + mode, monkeypatch)["sslmode"] == "require"


def test_stricter_encryption_is_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    assert options_for(f"{ADDRESS}?sslmode=verify-full", monkeypatch)["sslmode"] == "verify-full"


@pytest.mark.parametrize(
    "address",
    ["hunter2", "postgresql://a:x@hunter2@b/c", "mysql://a:hunter2@b/c", "postgresql://a:hunter2@b:port/c"],
)
def test_an_unusable_address_is_refused_without_showing_it(address: str) -> None:
    with pytest.raises(SettingsError) as refusal:
        make_engine(address)
    assert "hunter2" not in str(refusal.value)
