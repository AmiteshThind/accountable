"""Request bodies for organizations."""

from pydantic import BaseModel, ConfigDict

from backend.domain.validation import Name, OptionalIndustry, OptionalNotes, OptionalWebsite


class OrganizationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    website: OptionalWebsite = None
    industry: OptionalIndustry = None
    notes: OptionalNotes = None


class OrganizationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    website: OptionalWebsite = None
    industry: OptionalIndustry = None
    notes: OptionalNotes = None
