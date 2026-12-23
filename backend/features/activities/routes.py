"""API routes for activities."""

from typing import Any

from fastapi import APIRouter, Response

from backend.core.db import Conn
from backend.features.activities import service
from backend.features.activities.models import ActivityCreate, ActivityUpdate
from backend.features.people.service import Author

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", status_code=201)
def create_activity(body: ActivityCreate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.create_activity(conn, body, author)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, body: ActivityUpdate, conn: Conn, author: Author) -> dict[str, Any]:
    return service.update_activity(conn, activity_id, body, author)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn) -> Response:
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
