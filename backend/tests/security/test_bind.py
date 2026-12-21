import subprocess
import sys
from dataclasses import replace

import pytest

from backend.core.config import REPO_ROOT, UnsafeHostError, check_bind, load_settings


def test_default_host_is_local() -> None:
    settings = load_settings()
    check_bind(replace(settings, host="127.0.0.1", allow_remote=False))


@pytest.mark.parametrize("host", ["0.0.0.0", "192.168.1.10", "::", "localhost"])
def test_other_hosts_are_refused(host: str) -> None:
    with pytest.raises(UnsafeHostError, match="ACCOUNTABLE_ALLOW_REMOTE"):
        check_bind(replace(load_settings(), host=host, allow_remote=False))


def test_deliberate_setting_allows_it() -> None:
    check_bind(replace(load_settings(), host="0.0.0.0", allow_remote=True))


def test_server_refuses_to_start(tmp_path) -> None:
    env = {
        "PATH": "",
        "ACCOUNTABLE_HOST": "0.0.0.0",
        "ACCOUNTABLE_DB": str(tmp_path / "x.db"),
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
