"""API routes for activities."""

from typing import Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from backend.core.db import get_conn
from backend.features.activities import service
from backend.features.activities.models import ActivityCreate, ActivityUpdate

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", status_code=201)
def create_activity(body: ActivityCreate, conn: Connection = Depends(get_conn)) -> dict[str, Any]:
    return service.create_activity(conn, body)


@router.patch("/{activity_id}")
def update_activity(
    activity_id: int, body: ActivityUpdate, conn: Connection = Depends(get_conn)
) -> dict[str, Any]:
    return service.update_activity(conn, activity_id, body)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(get_conn)) -> Response:
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
