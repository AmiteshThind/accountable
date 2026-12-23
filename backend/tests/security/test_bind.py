import subprocess
import sys
from dataclasses import replace

import pytest

from backend.core.config import REPO_ROOT, Settings, UnsafeHostError, check_bind
from backend.tests.conftest import sqlite_url

SETTINGS = Settings(database_url="sqlite://", supabase_url="http://127.0.0.1:9")


def test_default_host_is_local() -> None:
    check_bind(SETTINGS)


@pytest.mark.parametrize("host", ["0.0.0.0", "192.168.1.10", "::", "localhost"])
def test_other_hosts_are_refused(host: str) -> None:
    with pytest.raises(UnsafeHostError, match="ACCOUNTABLE_ALLOW_REMOTE"):
        check_bind(replace(SETTINGS, host=host))


def test_deliberate_setting_allows_it() -> None:
    check_bind(replace(SETTINGS, host="0.0.0.0", allow_remote=True))


def test_server_refuses_to_start(tmp_path) -> None:
    env = {
        "PATH": "",
        "ACCOUNTABLE_HOST": "0.0.0.0",
        "DATABASE_URL": sqlite_url(tmp_path / "x.db"),
        "SUPABASE_URL": "http://127.0.0.1:9",
        "SUPABASE_PUBLISHABLE_KEY": "test",
        "ACCOUNTABLE_API_PORT": "8799",
    }
    result = subprocess.run(
        [sys.executable, "-m", "backend"],
        cwd=REPO_ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert result.returncode == 2
    assert "Refusing to listen on 0.0.0.0" in result.stderr
    assert not (tmp_path / "x.db").exists()
