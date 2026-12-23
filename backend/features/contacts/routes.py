"""API routes for contacts."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Response

from backend.core.clock import get_today
from backend.core.db import Conn
from backend.features.activities.timelines import contact_timeline
from backend.features.contacts import service
from backend.features.contacts.models import ContactCreate, ContactUpdate
from backend.features.people.service import Author

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("")
def list_contacts(conn: Conn) -> list[dict[str, Any]]:
    return service.list_contacts(conn)


@router.post("", status_code=201)
def create_contact(body: ContactCreate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.create_contact(conn, body, author)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Conn, today: date = Depends(get_today)) -> dict[str, Any]:
    return service.get_contact(conn, contact_id, today)


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactUpdate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.update_contact(conn, contact_id, body, author)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int, conn: Conn) -> dict[str, int]:
    return service.delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline")
def timeline(contact_id: int, conn: Conn) -> list[dict[str, Any]]:
    service.get_row(conn, contact_id)
    return contact_timeline(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn) -> Response:
    service.delete_contact(conn, contact_id)
    return Response(status_code=204)
