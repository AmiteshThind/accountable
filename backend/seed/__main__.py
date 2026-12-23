"""`npm run seed`: resets the database to the sample data (G3)."""

import sys
from datetime import date

from sqlalchemy import Engine

from backend.core.config import SettingsError, load_settings
from backend.core.db import is_postgres, make_engine, migration_conn
from backend.migrations import migrate
from backend.seed.generate import seed

CONFIRM_FLAG = "--delete-shared-data"


def reset(engine: Engine, arguments: list[str]) -> str:
    """Resets the data and says what it did. Refuses before connecting if the data is shared."""
    name = f"{engine.url.database} at {engine.url.host}" if is_postgres(engine) else engine.url.database
    if is_postgres(engine) and CONFIRM_FLAG not in arguments:
        raise SettingsError(
            f"This would wipe {name} and delete the whole team's data, so nothing was changed. "
            f"If you mean it, run: npm run seed -- {CONFIRM_FLAG}"
        )
    with migration_conn(engine) as conn:
        migrate(conn)
        data = seed(conn, date.today())
    return (
        f"Reset {name} to the sample data: {len(data.organizations)} organizations, "
        f"{len(data.contacts)} contacts, {len(data.deals)} deals and {len(data.activities)} activities."
    )


def main() -> None:
    try:
        engine = make_engine(load_settings().database_url)
        print(reset(engine, sys.argv[1:]))
        engine.dispose()
    except SettingsError as error:
        print(error, file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
