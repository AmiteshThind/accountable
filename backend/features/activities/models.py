"""Request bodies for activities."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from backend.domain.validation import Description

ActivityType = Literal["note", "call", "email"]


class ActivityCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime
    follow_up_date: date | None = None
    done: bool = False


class ActivityUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: ActivityType | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None
