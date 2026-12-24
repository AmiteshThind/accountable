"""One error format, `{"detail": "..."}`, worded to show to the user, with no internals."""

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("accountable")

SERVER_ERROR = "Something went wrong on the server. Try again, and restart the app if it keeps happening."

FIELD_LABELS = {
    "job_title": "Job title",
    "organization_id": "Organization",
    "contact_id": "Contact",
    "deal_id": "Deal",
    "close_date": "Close date",
    "occurred_at": "When it happened",
    "follow_up_date": "Follow-up date",
    "before_id": "Card above",
    "after_id": "Card below",
}


class NotFound(StarletteHTTPException):
    def __init__(self, what: str) -> None:
        super().__init__(404, f"That {what} doesn't exist. It may have been deleted.")


class Invalid(StarletteHTTPException):
    def __init__(self, message: str, field: str | None = None) -> None:
        super().__init__(422, message)
        self.field = field


def _label(field: str) -> str:
    return FIELD_LABELS.get(field, field.replace("_", " ").capitalize())


def _message(error: dict[str, Any]) -> tuple[str | None, str]:
    loc = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
    field = loc[-1] if loc else None
    label = _label(field) if field else "The request"
    kind = error.get("type", "")
    ctx = error.get("ctx") or {}
    if kind == "missing":
        return field, f"{label} is required."
    if kind in ("string_too_long", "too_long"):
        return field, f"{label} must be {ctx.get('max_length')} characters or fewer."
    if kind == "string_too_short":
        return field, f"{label} is required."
    if kind == "json_invalid":
        return None, "The request body isn't valid JSON."
    if kind == "extra_forbidden":
        return field, f"{label} isn't a field that can be set."
    if kind in ("less_than_equal", "less_than"):
        return field, f"{label} must be {ctx.get('le', ctx.get('lt'))} or less."
    if kind in ("greater_than_equal", "greater_than"):
        return field, f"{label} must be {ctx.get('ge', ctx.get('gt'))} or more."
    if kind.startswith("int") or kind.startswith("float"):
        return field, f"{label} must be a whole number."
    if kind.startswith("date"):
        return field, f"{label} must be a valid date."
    if kind == "literal_error" or kind == "enum":
        return field, f"{label} isn't one of the allowed values."
    if kind == "value_error":
        msg = str(error.get("msg", "")).removeprefix("Value error, ")
        if msg == "This is required.":
            return field, f"{label} is required."
        return field, msg
    return field, f"{label} isn't valid."


def validation_message(errors: list[Any]) -> str:
    """Every problem in one line, for somewhere that has no form to show them on."""
    return " ".join(dict.fromkeys(_message(error)[1] for error in errors))


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        first = "The request isn't valid."
        for i, error in enumerate(exc.errors()):
            field, message = _message(error)
            if i == 0:
                first = message
            if field and field not in fields:
                fields[field] = message
        return JSONResponse({"detail": first, "fields": fields}, status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, str) else "The request couldn't be completed."
        body: dict[str, Any] = {"detail": detail}
        field = getattr(exc, "field", None)
        if field:
            body["fields"] = {field: detail}
        return JSONResponse(body, status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(DataError)
    async def _unusable_value(_request: Request, _exc: DataError) -> JSONResponse:
        # Postgres refuses some values SQLite takes, such as an ID too big for its column.
        return JSONResponse({"detail": "The request has a value that can't be used."}, status_code=422)

    @app.exception_handler(Exception)
    async def _unexpected(_request: Request, exc: Exception) -> JSONResponse:
        log.exception("Unexpected error", exc_info=exc)
        return JSONResponse(
            {"detail": SERVER_ERROR},
            status_code=500,
        )
