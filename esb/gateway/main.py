import asyncio
import logging
import time
import uuid
from contextlib import asynccontextmanager
from typing import Any, Dict, Optional

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from prometheus_client import Counter, Histogram, generate_latest
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

from config.settings import settings
from gateway.load_balancer import LoadBalancer
from gateway.router import ESBRouter
from middleware.auth_middleware import AuthMiddleware
from middleware.rate_limiter import RateLimiter
from middleware.request_logger import RequestLogger
from services.orchestrator import PurchaseOrchestrator
from utils.circuit_breaker import CircuitBreakerRegistry
from utils.health_checker import HealthChecker


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("esb.gateway")


REQUEST_COUNT = Counter(
    "esb_requests_total",
    "Total ESB gateway requests",
    ["method", "endpoint", "status"],
)
REQUEST_LATENCY = Histogram(
    "esb_request_duration_seconds",
    "ESB request latency",
    ["endpoint"],
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage startup and shutdown lifecycle."""
    logger.info("Enterprise Service Bus starting up...")

    # Initialise shared singletons
    app.state.load_balancer = LoadBalancer(settings.service_instances)
    app.state.circuit_breakers = CircuitBreakerRegistry()
    app.state.health_checker = HealthChecker(app.state.load_balancer)
    app.state.orchestrator = PurchaseOrchestrator(
        load_balancer=app.state.load_balancer,
        circuit_breakers=app.state.circuit_breakers,
    )

    # Start background health-check loop
    health_task = asyncio.create_task(
        app.state.health_checker.run_health_checks(interval=settings.health_check_interval)
    )

    logger.info("ESB Gateway ready | Listening on %s:%s", settings.host, settings.port)
    yield

    # Graceful shutdown
    health_task.cancel()
    logger.info("ESB Gateway shutting down gracefully...")


# FastAPI Application

app = FastAPI(
    title="Enterprise Service Bus - API Gateway",
    description=(
        "Central ESB gateway with load balancing, circuit breakers, and full "
        "purchase orchestration: TEP Store → Choice Bank KYC → M-Pesa payment."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        duration = time.perf_counter() - start
        REQUEST_COUNT.labels(
            method=request.method,
            endpoint=request.url.path,
            status=response.status_code,
        ).inc()
        REQUEST_LATENCY.labels(endpoint=request.url.path).observe(duration)
        response.headers["X-Response-Time"] = f"{duration:.4f}s"
        return response


class CorrelationIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        correlation_id = request.headers.get("X-Correlation-ID", str(uuid.uuid4()))
        request.state.correlation_id = correlation_id
        response = await call_next(request)
        response.headers["X-Correlation-ID"] = correlation_id
        return response


app.add_middleware(MetricsMiddleware)
app.add_middleware(CorrelationIDMiddleware)
app.add_middleware(RequestLogger)
app.add_middleware(RateLimiter, requests_per_minute=settings.rate_limit_rpm)


security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
    request: Request = None,
) -> Dict[str, Any]:
    """Validate ESB gateway bearer token."""
    if not credentials:
        raise HTTPException(status_code=401, detail="Authorization header required")
    auth = AuthMiddleware(settings.jwt_secret)
    return await auth.validate_token(credentials.credentials)



router = ESBRouter(prefix="/api/v1")


@app.get("/health", tags=["Operations"])
async def health_check(request: Request):
    """Gateway liveness/readiness probe."""
    lb: LoadBalancer = request.app.state.load_balancer
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "services": lb.get_service_health_summary(),
    }


@app.get("/metrics", tags=["Operations"])
async def metrics():
    """Prometheus metrics endpoint."""
    return Response(generate_latest(), media_type="text/plain")


@app.post("/api/v1/purchase/initiate", tags=["Purchase Flow"])
async def initiate_purchase(
    payload: Dict[str, Any],
    request: Request,
    user: Dict = Depends(get_current_user),
):
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    correlation_id = request.state.correlation_id

    logger.info("Purchase initiated | user=%s | corr=%s", user.get("sub"), correlation_id)

    result = await orchestrator.execute_purchase_flow(
        user_id=user.get("sub"),
        payload=payload,
        correlation_id=correlation_id,
    )
    return JSONResponse(content=result)


@app.get("/api/v1/purchase/status/{transaction_id}", tags=["Purchase Flow"])
async def purchase_status(
    transaction_id: str,
    request: Request,
    user: Dict = Depends(get_current_user),
):
    # Query the current status of a purchase transaction
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    return await orchestrator.get_transaction_status(transaction_id)


@app.post("/api/v1/mpesa/callback", tags=["M-Pesa"])
async def mpesa_callback(payload: Dict[str, Any], request: Request):
    # M-Pesa payment gateway callback endpoint (no auth — whitelisted IP)
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    return await orchestrator.handle_mpesa_callback(payload)


@app.get("/api/v1/wallet/{user_id}", tags=["Wallet"])
async def get_wallet(
    user_id: str,
    request: Request,
    user: Dict = Depends(get_current_user),
):
    # Retrieve wallet balance and transaction history.
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    return await orchestrator.get_wallet(user_id)


# Load Balancer

@app.get("/api/v1/admin/lb/status", tags=["Admin"])
async def lb_status(request: Request, user: Dict = Depends(get_current_user)):
    """Load balancer status and instance weights."""
    lb: LoadBalancer = request.app.state.load_balancer
    return lb.get_detailed_status()


@app.post("/api/v1/admin/lb/drain/{instance_id}", tags=["Admin"])
async def drain_instance(
    instance_id: str,
    request: Request,
    user: Dict = Depends(get_current_user),
):
    """Gracefully drain traffic from a service instance."""
    lb: LoadBalancer = request.app.state.load_balancer
    lb.drain_instance(instance_id)
    return {"message": f"Instance {instance_id} is being drained"}


if __name__ == "__main__":
    uvicorn.run(
        "gateway.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        workers=settings.workers,
        log_level="info",
    )
