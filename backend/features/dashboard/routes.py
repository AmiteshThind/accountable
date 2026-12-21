"""API route for the dashboard."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from backend.core.clock import get_today
from backend.core.db import get_conn
from backend.features.dashboard.service import build_dashboard

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def dashboard(conn: Connection = Depends(get_conn), today: date = Depends(get_today)) -> dict[str, Any]:
    return build_dashboard(conn, today)
