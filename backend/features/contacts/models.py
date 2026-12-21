"""Request bodies for contacts."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

from backend.domain.validation import Name, OptionalEmail, OptionalJobTitle, OptionalPhone

Status = Literal["lead", "qualified", "customer"]


class ContactCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: OptionalEmail = None
    phone: OptionalPhone = None
    job_title: OptionalJobTitle = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    email: OptionalEmail = None
    phone: OptionalPhone = None
    job_title: OptionalJobTitle = None
    organization_id: int | None = None
    status: Status | None = None
