"""Who added each record and who last changed it. Existing rows keep an empty author."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False),
    )
    for table in ("organizations", "contacts", "deals", "activities"):
        for name in ("created_by", "updated_by"):
            op.add_column(
                table, sa.Column(name, sa.String(36), sa.ForeignKey("people.id")), inline_references=True
            )

    op.add_column("activities", sa.Column("updated_at", sa.DateTime))
    activities = sa.table("activities", sa.column("created_at"), sa.column("updated_at"))
    op.execute(sa.update(activities).values(updated_at=activities.c.created_at))
    # A batch, because SQLite can only add NOT NULL by rebuilding the table.
    with op.batch_alter_table("activities") as batch:
        batch.alter_column("updated_at", existing_type=sa.DateTime(), nullable=False)
