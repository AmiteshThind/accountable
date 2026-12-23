"""Serves the built frontend, so the whole app is one service."""

import mimetypes
import os
from pathlib import Path

from fastapi import FastAPI
from starlette.exceptions import HTTPException
from starlette.responses import FileResponse, Response
from starlette.staticfiles import StaticFiles
from starlette.types import Scope

# Windows can have another type for .js in its registry, and browsers refuse scripts with the wrong one.
mimetypes.add_type("text/javascript", ".js")


class _Assets(StaticFiles):
    """Vite puts a hash of the contents in these files' names, so a browser can keep them for good."""

    def file_response(
        self,
        full_path: str | os.PathLike[str],
        stat_result: os.stat_result,
        scope: Scope,
        status_code: int = 200,
    ) -> Response:
        response = super().file_response(full_path, stat_result, scope, status_code)
        response.headers["cache-control"] = "public, max-age=31536000, immutable"
        return response


def serve_frontend(app: FastAPI, built: Path) -> None:
    """Call this last: it answers every address no other route has."""
    app.mount("/assets", _Assets(directory=built / "assets"))
    # Listed once, so an address can only ever name one of these and never a path out of the folder.
    files = {file.name: file for file in built.iterdir() if file.is_file()}

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def page(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "That address doesn't exist.")
        return FileResponse(files.get(path, files["index.html"]))
