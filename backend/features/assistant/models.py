"""What the browser sends the assistant, and what it can be asked to change (C3, C9)."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.features.activities.models import ActivityType, ActivityUpdate
from backend.features.contacts.models import ContactCreate, ContactUpdate
from backend.features.deals.models import DealCreate, DealUpdate
from backend.features.organizations.models import OrganizationCreate, OrganizationUpdate

MAX_MESSAGE = 2_000
MAX_ANSWER = 10_000
MAX_MESSAGES = 20
MAX_LINKS = 5

RecordKind = Literal["organization", "contact", "deal"]


class RecordRef(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: RecordKind
    id: int
    name: str = Field(max_length=200)


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=MAX_ANSWER)
    # The records an earlier answer linked to, so "move it to Won" can be understood.
    records: list[RecordRef] = Field(default=[], max_length=MAX_LINKS)


class Conversation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)
    # The browser's own clock, with no time zone, because the server's runs on UTC.
    now: datetime

    @model_validator(mode="after")
    def _ends_with_a_question(self) -> "Conversation":
        if self.messages[-1].role != "user":
            raise ValueError("Ask a question to continue.")
        if any(m.role == "user" and len(m.text) > MAX_MESSAGE for m in self.messages):
            raise ValueError(f"Messages must be {MAX_MESSAGE:,} characters or fewer.")
        return self


class ChangeRequest(BaseModel):
    """A change the model asked for: which tool, and what it was given."""

    model_config = ConfigDict(extra="forbid")

    tool: str = Field(max_length=50)
    arguments: dict[str, Any]


class Edit(BaseModel):
    id: int
    # Models often send null for a field they mean to leave alone, so emptying one is said outright.
    clear: list[str] = Field(default=[], description="Names of fields to empty")


class EditOrganization(Edit, OrganizationUpdate):
    pass


class EditContact(Edit, ContactUpdate):
    pass


class EditDeal(Edit, DealUpdate):
    pass


class LogActivity(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: ActivityType
    contact_id: int | None = Field(default=None, description="Give this or deal_id, not both")
    deal_id: int | None = None
    description: str
    occurred_at: datetime | None = Field(
        default=None, description="Local time, like 2026-12-21T15:00. Leave it out for now"
    )
    follow_up_date: str | None = Field(default=None, description="YYYY-MM-DD")


class EditActivity(Edit, ActivityUpdate):
    pass


CHANGES: dict[str, tuple[type[BaseModel], str]] = {
    "add_organization": (OrganizationCreate, "Propose adding an organization."),
    "edit_organization": (EditOrganization, "Propose changing an organization."),
    "add_contact": (ContactCreate, "Propose adding a contact."),
    "edit_contact": (EditContact, "Propose changing a contact."),
    "add_deal": (DealCreate, "Propose adding a deal. It needs an organization that already exists."),
    "edit_deal": (EditDeal, "Propose changing a deal, including moving it to another stage."),
    "log_activity": (LogActivity, "Propose logging a note, call or email on one contact or one deal."),
    "edit_activity": (
        EditActivity,
        "Propose changing an activity, or marking its follow-up done or not done.",
    ),
}
