"""The people who have added or changed a record (W1, W6)."""

from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Label, Table, select
from sqlalchemy.dialects import postgresql, sqlite

from backend.core.auth import Person
from backend.core.db import Conn, is_postgres
from backend.core.schema import people


def current_person(request: Request) -> Person:
    """Set by the security middleware from the checked token, never from the request itself."""
    return request.state.person


CurrentPerson = Annotated[Person, Depends(current_person)]


def save_person(conn: Connection, person: Person) -> None:
    """Keeps their latest email, so names outlast accounts. Two requests at once are fine."""
    make_insert = postgresql.insert if is_postgres(conn) else sqlite.insert
    conn.execute(
        make_insert(people)
        .values(id=person.id, email=person.email)
        .on_conflict_do_update(index_elements=[people.c.id], set_={"email": person.email})
    )


def _author(conn: Conn, person: CurrentPerson) -> str:
    save_person(conn, person)
    return person.id


# The ID to record as `created_by` or `updated_by`. Asking for it saves the person first.
Author = Annotated[str, Depends(_author, scope="function")]


def author_emails(table: Table) -> list[Label[Any]]:
    """The emails behind `created_by` and `updated_by`, which `row_dict` turns into names."""
    return [
        select(people.c.email).where(people.c.id == table.c[name]).scalar_subquery().label(f"{name}_email")
        for name in ("created_by", "updated_by")
    ]
