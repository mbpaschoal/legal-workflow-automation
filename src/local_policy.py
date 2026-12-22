"""Shared HTTP controls for the two loopback services. No user authentication."""

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from starlette.datastructures import MutableHeaders
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

HEADERS = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}


class LocalResponseHeaders:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        async def send_with_headers(message: Message):
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message).update(HEADERS)
            await send(message)

        await self.app(scope, receive, send_with_headers)


async def server_error(request, exc):
    # Unhandled failures are processed outside the user middleware stack.
    return JSONResponse({"detail": "Internal server error"}, status_code=500, headers=HEADERS)


def configure_local_http(app: FastAPI):
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"],
                       www_redirect=False)
    # Added last to include host rejections as well as ordinary route responses.
    app.add_middleware(LocalResponseHeaders)
    app.add_exception_handler(Exception, server_error)
