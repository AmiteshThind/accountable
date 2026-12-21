"""API routes for contacts."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from backend.core.clock import get_today
from backend.core.db import get_conn
from backend.features.activities.timelines import contact_timeline
from backend.features.contacts import service
from backend.features.contacts.models import ContactCreate, ContactUpdate

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("")
def list_contacts(conn: Connection = Depends(get_conn)) -> list[dict[str, Any]]:
    return service.list_contacts(conn)


@router.post("", status_code=201)
def create_contact(body: ContactCreate, conn: Connection = Depends(get_conn)) -> dict[str, Any]:
    return service.create_contact(conn, body)


@router.get("/{contact_id}")
def get_contact(
    contact_id: int, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.get_contact(conn, contact_id, today)


@router.patch("/{contact_id}")
def update_contact(
    contact_id: int, body: ContactUpdate, conn: Connection = Depends(get_conn)
) -> dict[str, Any]:
    return service.update_contact(conn, contact_id, body)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int, conn: Connection = Depends(get_conn)) -> dict[str, int]:
    return service.delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline")
def timeline(contact_id: int, conn: Connection = Depends(get_conn)) -> list[dict[str, Any]]:
    service.get_row(conn, contact_id)
    return contact_timeline(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn)) -> Response:
    service.delete_contact(conn, contact_id)
    return Response(status_code=204)
