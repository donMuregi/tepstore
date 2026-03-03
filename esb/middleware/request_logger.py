"""
Request Logger Middleware
==========================
Emits one structured log line per HTTP request/response containing:

  - HTTP method, path, query string
  - Response status code
  - Wall-clock duration (ms)
  - Request/response body sizes (bytes)
  - Client IP address  (X-Forwarded-For aware)
  - Correlation ID     (set by CorrelationIDMiddleware upstream)
  - User-Agent string

Log level is chosen automatically:
  - 5xx responses  → ERROR
  - 4xx responses  → WARNING
  - Slow requests  → WARNING  (threshold: SLOW_REQUEST_MS)
  - Everything else → INFO

The log record is emitted as a flat key=value string by default so it
can be ingested by log aggregators (Loki, CloudWatch, Datadog) without
extra parsing.  Set LOG_FORMAT=json in the environment to switch to
newline-delimited JSON.
"""

import json
import logging
import os
import time
from typing import Optional

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from starlette.types import ASGIApp

logger = logging.getLogger("esb.access")

# Requests slower than this (ms) are logged at WARNING level
SLOW_REQUEST_MS: float = float(os.getenv("SLOW_REQUEST_MS", "2000"))

# Paths that produce noisy INFO logs and can be downgraded to DEBUG
_QUIET_PATHS = frozenset({"/health", "/metrics", "/api/docs", "/api/redoc", "/openapi.json"})

# Emit JSON lines instead of key=value when LOG_FORMAT=json
_JSON_FORMAT: bool = os.getenv("LOG_FORMAT", "").lower() == "json"


def _client_ip(request: Request) -> str:
    """Return the real client IP, respecting X-Forwarded-For."""
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _format(fields: dict) -> str:
    if _JSON_FORMAT:
        return json.dumps(fields, separators=(",", ":"))
    return " ".join(f"{k}={v}" for k, v in fields.items())


class RequestLogger(BaseHTTPMiddleware):
    """Structured access logger — one line per request."""

    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)

    async def dispatch(self, request: Request, call_next) -> Response:
        started_at = time.perf_counter()

        # ── capture request body size without consuming the stream ────────────
        content_length_in: Optional[str] = request.headers.get("content-length")
        req_bytes: int = int(content_length_in) if content_length_in else 0

        # ── forward to next layer ─────────────────────────────────────────────
        response: Response = await call_next(request)

        # ── timing ───────────────────────────────────────────────────────────
        duration_ms = (time.perf_counter() - started_at) * 1000

        # ── response body size ────────────────────────────────────────────────
        content_length_out: Optional[str] = response.headers.get("content-length")
        resp_bytes: int = int(content_length_out) if content_length_out else 0

        # ── metadata ──────────────────────────────────────────────────────────
        corr_id: str = getattr(request.state, "correlation_id", "-")
        client_ip: str = _client_ip(request)
        user_agent: str = request.headers.get("user-agent", "-")
        query: str = f"?{request.url.query}" if request.url.query else ""

        fields = {
            "method":    request.method,
            "path":      request.url.path + query,
            "status":    response.status_code,
            "ms":        f"{duration_ms:.2f}",
            "req_bytes": req_bytes,
            "res_bytes": resp_bytes,
            "corr":      corr_id,
            "ip":        client_ip,
            "ua":        f'"{user_agent}"',
        }

        msg = _format(fields)

        # ── choose log level ──────────────────────────────────────────────────
        status = response.status_code
        is_quiet = request.url.path in _QUIET_PATHS

        if status >= 500:
            logger.error(msg)
        elif status >= 400:
            logger.warning(msg)
        elif duration_ms >= SLOW_REQUEST_MS:
            logger.warning("SLOW_REQUEST %s", msg)
        elif is_quiet:
            logger.debug(msg)
        else:
            logger.info(msg)

        return response

