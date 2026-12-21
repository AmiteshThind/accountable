"""API routes for organizations."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from backend.core.clock import get_today
from backend.core.db import get_conn
from backend.features.organizations import service
from backend.features.organizations.models import OrganizationCreate, OrganizationUpdate

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("")
def list_organizations(conn: Connection = Depends(get_conn)) -> list[dict[str, Any]]:
    return service.list_organizations(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate, conn: Connection = Depends(get_conn)) -> dict[str, Any]:
    return service.create_organization(conn, body)


@router.get("/{org_id}")
def get_organization(
    org_id: int, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.get_organization(conn, org_id, today)


@router.patch("/{org_id}")
def update_organization(
    org_id: int, body: OrganizationUpdate, conn: Connection = Depends(get_conn)
) -> dict[str, Any]:
    return service.update_organization(conn, org_id, body)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int, conn: Connection = Depends(get_conn)) -> dict[str, int]:
    return service.delete_impact(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Connection = Depends(get_conn)) -> Response:
    service.delete_organization(conn, org_id)
    return Response(status_code=204)
