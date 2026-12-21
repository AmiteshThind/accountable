"""API routes for deals."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from backend.core.clock import get_today
from backend.core.db import get_conn
from backend.features.activities.timelines import deal_timeline
from backend.features.deals import service
from backend.features.deals.models import DealCreate, DealMove, DealUpdate

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("")
def list_deals(
    conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> list[dict[str, Any]]:
    return service.list_deals(conn, today)


@router.post("", status_code=201)
def create_deal(
    body: DealCreate, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.create_deal(conn, body, today)


@router.get("/{deal_id}")
def get_deal(
    deal_id: int, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.get_row(conn, deal_id, today)


@router.patch("/{deal_id}")
def update_deal(
    deal_id: int, body: DealUpdate, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.update_deal(conn, deal_id, body, today)


@router.post("/{deal_id}/move")
def move_deal(
    deal_id: int, body: DealMove, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> dict[str, Any]:
    return service.move_deal(conn, deal_id, body, today)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int, conn: Connection = Depends(get_conn)) -> dict[str, int]:
    return service.delete_impact(conn, deal_id)


@router.get("/{deal_id}/timeline")
def timeline(
    deal_id: int, conn: Connection = Depends(get_conn), today: date = Depends(get_today)
) -> list[dict[str, Any]]:
    service.get_row(conn, deal_id, today)
    return deal_timeline(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)) -> Response:
    service.delete_deal(conn, deal_id)
    return Response(status_code=204)
