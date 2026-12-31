"""Serves the built website and the API from one address, as Vite's proxy does in development."""
from __future__ import annotations

import mimetypes
from pathlib import Path

from starlette.exceptions import HTTPException
from starlette.responses import PlainTextResponse
from starlette.staticfiles import StaticFiles

mimetypes.add_type("application/manifest+json", ".webmanifest")
API = "/api"
HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000",
}


class Site:
    """/api/... goes to the API without that prefix; anything else is a file of the website or one of its pages."""

    def __init__(self, api, pages: str | Path):
        self.api = api
        self.files = StaticFiles(directory=pages, html=True)

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        if scope["type"] == "lifespan":
            await self.api(scope, receive, send)
        elif path == API or path.startswith(API + "/"):
            inner = path[len(API):] or "/"
            await self.api({**scope, "path": inner, "raw_path": scope.get("raw_path", path.encode())[len(API):] or b"/"}, receive, send)
        elif scope["type"] == "http":
            response = await self._page(path, scope)
            response.headers.update(HEADERS)
            await response(scope, receive, send)

    async def _page(self, path: str, scope):
        try:
            response = await self.files.get_response(self.files.get_path(scope), scope)
        except HTTPException as problem:
            # Addresses such as /documents are pages of the app itself. A missing file has an extension.
            if problem.status_code != 404 or Path(path).suffix:
                return PlainTextResponse(problem.detail, problem.status_code)
            response = await self.files.get_response("index.html", scope)
        # Files under /assets have their content in their name; everything else can change with a release.
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if path.startswith("/assets/") else "no-cache"
        return response
