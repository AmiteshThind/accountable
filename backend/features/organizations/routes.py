"""API routes for organizations."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Response

from backend.core.clock import get_today
from backend.core.db import Conn
from backend.features.organizations import service
from backend.features.organizations.models import OrganizationCreate, OrganizationUpdate
from backend.features.people.service import Author

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("")
def list_organizations(conn: Conn) -> list[dict[str, Any]]:
    return service.list_organizations(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.create_organization(conn, body, author)


@router.get("/{org_id}")
def get_organization(org_id: int, conn: Conn, today: date = Depends(get_today)) -> dict[str, Any]:
    return service.get_organization(conn, org_id, today)


@router.patch("/{org_id}")
def update_organization(org_id: int, body: OrganizationUpdate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.update_organization(conn, org_id, body, author)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int, conn: Conn) -> dict[str, int]:
    return service.delete_impact(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Conn) -> Response:
    service.delete_organization(conn, org_id)
    return Response(status_code=204)
