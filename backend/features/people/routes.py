"""API route for the signed-in person."""

from fastapi import APIRouter

from backend.domain.people import display_name, initials
from backend.features.people.service import CurrentPerson

router = APIRouter(prefix="/api/me", tags=["people"])


@router.get("")
def me(person: CurrentPerson) -> dict[str, str]:
    return {"name": display_name(person.email), "initials": initials(person.email), "email": person.email}
