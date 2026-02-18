import logging
import time
from collections import defaultdict, deque
from typing import Deque, Dict

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

logger = logging.getLogger("esb.rate_limiter")


class RateLimiter(BaseHTTPMiddleware):
    # Sliding-window rate limiter: N requests per 60-second window per IP.

    EXEMPT_PATHS = {"/health", "/metrics", "/api/docs", "/api/redoc", "/openapi.json"}

    def __init__(self, app, requests_per_minute: int = 100):
        super().__init__(app)
        self._rpm = requests_per_minute
        self._windows: Dict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.url.path in self.EXEMPT_PATHS:
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        window = self._windows[client_ip]

        # Remove timestamps older than 60 seconds
        while window and window[0] < now - 60:
            window.popleft()

        if len(window) >= self._rpm:
            logger.warning("Rate limit exceeded | ip=%s", client_ip)
            return JSONResponse(
                status_code=429,
                content={
                    "error": "rate_limit_exceeded",
                    "detail": f"Max {self._rpm} requests per minute",
                    "retry_after": 60,
                },
                headers={"Retry-After": "60"},
            )

        window.append(now)
        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(self._rpm)
        response.headers["X-RateLimit-Remaining"] = str(self._rpm - len(window))
        return response
