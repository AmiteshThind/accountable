"""Starts the API server: `uv run python -m backend`."""

import sys

import uvicorn

from backend.core.config import REPO_ROOT, UnsafeHostError, check_bind, load_settings


def main() -> None:
    settings = load_settings()
    try:
        check_bind(settings)
    except UnsafeHostError as error:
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
