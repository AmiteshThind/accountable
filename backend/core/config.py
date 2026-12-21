"""Settings, read from the environment once at startup."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

LOCAL_HOSTS = ("127.0.0.1", "localhost")


@dataclass(frozen=True)
class Settings:
    host: str
    port: int
    reload: bool
    db_path: Path
    allow_remote: bool
    dev: bool


def load_settings() -> Settings:
    return Settings(
        host=os.environ.get("ACCOUNTABLE_HOST", "127.0.0.1"),
        port=int(os.environ.get("ACCOUNTABLE_API_PORT", "8765")),
        reload=os.environ.get("ACCOUNTABLE_RELOAD") == "1",
        db_path=Path(os.environ.get("ACCOUNTABLE_DB", REPO_ROOT / "data" / "accountable.db")),
        allow_remote=os.environ.get("ACCOUNTABLE_ALLOW_REMOTE") == "1",
        dev=os.environ.get("ACCOUNTABLE_RELOAD") == "1",
    )


class UnsafeHostError(RuntimeError):
    pass


def check_bind(settings: Settings) -> None:
    """X1: only listen on this computer unless the person has said otherwise on purpose."""
    if settings.host != "127.0.0.1" and not settings.allow_remote:
        raise UnsafeHostError(
            f"Refusing to listen on {settings.host}. Accountable only listens on 127.0.0.1. "
            "Set ACCOUNTABLE_ALLOW_REMOTE=1 if you really mean to expose it."
        )
