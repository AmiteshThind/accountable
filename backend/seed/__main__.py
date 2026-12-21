"""`uv run python -m backend.seed`: resets the database to the sample data (G3)."""

from datetime import date

from backend.core.config import load_settings
from backend.core.db import make_engine
from backend.core.schema import metadata
from backend.seed.generate import seed_database


def main() -> None:
    settings = load_settings()
    engine = make_engine(settings.db_path)
    metadata.create_all(engine)
    data = seed_database(engine, date.today())
    engine.dispose()
    print(
        f"Reset {settings.db_path} to the sample data: {len(data.organizations)} organizations, "
        f"{len(data.contacts)} contacts, {len(data.deals)} deals and {len(data.activities)} activities."
    )


if __name__ == "__main__":
    main()
