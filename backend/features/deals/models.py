"""Request bodies for deals."""

from datetime import date

from pydantic import BaseModel, ConfigDict

from backend.domain.stages import Stage
from backend.domain.validation import Money, Name, Percent


class DealCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage
    value: Money = 0
    probability: Percent | None = None
    close_date: date | None = None


class DealUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value: Money | None = None
    probability: Percent | None = None
    close_date: date | None = None


class DealMove(BaseModel):
    """Puts a deal in `stage`, between the card above it (`before_id`) and the card below it
    (`after_id`). Leave both out to drop it into an empty column."""

    model_config = ConfigDict(extra="forbid")

    stage: Stage
    before_id: int | None = None
    after_id: int | None = None
