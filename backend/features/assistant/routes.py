"""API routes for the assistant. Neither takes `Conn`, because neither may write (X18)."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Request
from starlette.exceptions import HTTPException

from backend.core.clock import get_today
from backend.features.assistant import service
from backend.features.assistant.models import ChangeRequest, Conversation
from backend.features.assistant.openrouter import AssistantProblem

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.post("")
def answer(body: Conversation, request: Request, today: date = Depends(get_today)) -> dict[str, Any]:
    state = request.app.state
    try:
        return service.answer(state.settings, state.engine, body, today)
    except AssistantProblem as problem:
        # Always 503: OpenRouter's own 401 would look like the person being signed out (A4).
        raise HTTPException(503, problem.message) from None


@router.post("/preview")
def preview(body: ChangeRequest, request: Request, today: date = Depends(get_today)) -> dict[str, Any]:
    return service.preview(request.app.state.engine, body.tool, body.arguments, today)
