"""Settings, read from the environment first and then from `.env`."""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import dotenv_values

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env"

LOCAL_HOSTS = ("127.0.0.1", "localhost")
REQUIRED = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
OPENROUTER_URL = "https://openrouter.ai/api/v1"
OPENROUTER_MODEL = "openrouter/free"


class SettingsError(RuntimeError):
    """A setting is missing or unusable. The message is fit to print and never holds a secret."""


class UnsafeHostError(SettingsError):
    pass


@dataclass(frozen=True)
class Settings:
    # Holds the database password, so it stays out of anything printed or logged (X14).
    database_url: str = field(repr=False)
    supabase_url: str
    host: str = "127.0.0.1"
    port: int = 8765
    reload: bool = False
    allow_remote: bool = False
    # The app's own name on the internet, which Render sets.
    public_host: str | None = None
    # The built frontend. Not set in development, where Vite serves the pages.
    frontend_dir: Path | None = None
    # Without a key the assistant says it isn't set up, and everything else works (Decision 28).
    openrouter_key: str | None = field(default=None, repr=False)
    openrouter_model: str = OPENROUTER_MODEL
    openrouter_url: str = OPENROUTER_URL


def load_settings(environ: Mapping[str, str] = os.environ, env_file: Path = ENV_FILE) -> Settings:
    values = {**dotenv_values(env_file), **{key: value for key, value in environ.items() if value}}
    missing = [name for name in REQUIRED if not values.get(name)]
    if missing:
        raise SettingsError(f"Accountable can't start without {', '.join(missing)}. Set it in .env.")

    def read(name: str, default: str = "") -> str:
        return values.get(name) or default

    public_host = read("RENDER_EXTERNAL_HOSTNAME").lower() or None
    # Render chooses the port. Anywhere else, PORT could be meant for some other program.
    default_port = read("PORT", "10000") if public_host else "8765"
    return Settings(
        database_url=read("DATABASE_URL"),
        supabase_url=_secure_url("SUPABASE_URL", read("SUPABASE_URL")),
        host=read("ACCOUNTABLE_HOST", "127.0.0.1"),
        port=int(read("ACCOUNTABLE_API_PORT", default_port)),
        reload=read("ACCOUNTABLE_RELOAD") == "1",
        allow_remote=read("ACCOUNTABLE_ALLOW_REMOTE") == "1",
        public_host=public_host,
        frontend_dir=_frontend_dir(read("ACCOUNTABLE_FRONTEND")),
        openrouter_key=read("OPENROUTER_API_KEY") or None,
        openrouter_model=read("OPENROUTER_MODEL", OPENROUTER_MODEL),
        openrouter_url=_secure_url("OPENROUTER_URL", read("OPENROUTER_URL", OPENROUTER_URL)),
    )


def _frontend_dir(value: str) -> Path | None:
    if not value:
        return None
    built = REPO_ROOT / value
    if not (built / "index.html").is_file():
        raise SettingsError("The frontend hasn't been built yet. Run `npm run build` first.")
    return built


def _secure_url(name: str, value: str) -> str:
    parts = urlsplit(value)
    # One address proves who people are and the other is sent records, so plain HTTP won't do.
    if parts.scheme != "https" and not (parts.scheme == "http" and parts.hostname in LOCAL_HOSTS):
        raise SettingsError(f"{name} must start with https://.")
    return value.rstrip("/")


def check_bind(settings: Settings) -> None:
    """X1: only listen on this computer unless the person has said otherwise on purpose."""
    if settings.host != "127.0.0.1" and not settings.allow_remote:
        raise UnsafeHostError(
            f"Refusing to listen on {settings.host}. Accountable only listens on 127.0.0.1. "
            "Set ACCOUNTABLE_ALLOW_REMOTE=1 if you really mean to expose it."
        )
