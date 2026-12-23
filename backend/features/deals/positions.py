"""Card order within a pipeline column.

Each deal has a float position; a column shows its deals by position, smallest first. A moved card
goes halfway between its new neighbours. When the gap gets too small to split, the column is
renumbered with even gaps.
"""

from sqlalchemy import Connection, bindparam, func, select, update

from backend.core.schema import deals

STEP = 1024.0
MIN_GAP = 1e-6


def position_between(above: float | None, below: float | None) -> float | None:
    """The position for a card between `above` and `below` (either may be missing), or None if
    the gap is too small and the column needs renumbering first."""
    if above is None and below is None:
        return 0.0
    if above is None:
        assert below is not None
        return below - STEP
    if below is None:
        return above + STEP
    if below - above < MIN_GAP * 2:
        return None
    middle = (above + below) / 2
    if not above < middle < below:
        return None
    return middle


def top_position(conn: Connection, stage: str) -> float:
    lowest = conn.execute(select(func.min(deals.c.position)).where(deals.c.stage == stage)).scalar()
    return 0.0 if lowest is None else lowest - STEP


def renumber(conn: Connection, stage: str, exclude_id: int | None = None) -> None:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    ids = conn.execute(query).scalars().all()  # read them all before writing, or SQLite revisits rows
    if ids:
        conn.execute(
            update(deals)
            .where(deals.c.id == bindparam("deal_id"))
            .values(position=bindparam("new_position")),
            [{"deal_id": deal_id, "new_position": (i + 1) * STEP} for i, deal_id in enumerate(ids)],
        )
