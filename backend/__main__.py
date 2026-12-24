"""Starts the API server: `uv run python -m backend`."""

import sys

from backend.core.config import REPO_ROOT, SettingsError, check_bind, load_settings


def main() -> None:
    try:
        settings = load_settings()
        check_bind(settings)
        # Loaded only now, because they're slow to load and a refusal doesn't need them.
        import uvicorn

        from backend.core.db import make_engine

        # Uvicorn would bury a bad address in a traceback, so find it here. This doesn't connect.
        make_engine(settings.database_url).dispose()
    except SettingsError as error:
        print(error, file=sys.stderr)
        sys.exit(2)
    uvicorn.run(
        "backend.app:create_app",
        factory=True,
        host=settings.host,
        port=settings.port,
        reload=settings.reload,
        reload_dirs=[str(REPO_ROOT / "backend")] if settings.reload else None,
        server_header=False,
    )


if __name__ == "__main__":
    main()
