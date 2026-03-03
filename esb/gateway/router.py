"""
ESB Router
===========
Wires all domain sub-routers into a single versioned router that is
mounted on the main FastAPI application.

Sub-routers:
  /api/v1/purchase  — end-to-end product purchase saga
  /api/v1/wallet    — wallet balance & transaction history
  /api/v1/mpesa     — M-Pesa STK push & callback
  /api/v1/admin     — load-balancer + circuit-breaker admin endpoints

Each sub-router declares its own prefix, tags, and dependencies so
`main.py` only needs a single `app.include_router(esb_router)` call.

Usage in main.py
----------------
    from gateway.router import esb_router
    app.include_router(esb_router)
"""

import logging
import time
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Security
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config.settings import settings
from gateway.load_balancer import LoadBalancer
from middleware.auth_middleware import AuthMiddleware
from services.orchestrator import PurchaseOrchestrator
from utils.circuit_breaker import CircuitBreakerRegistry

logger = logging.getLogger("esb.router")

# Shared auth dependency

_security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(_security),
) -> Dict[str, Any]:
    # Validate the internal ESB gateway JWT.  Raises 401 on failure.
    if not credentials:
        raise HTTPException(status_code=401, detail="Authorization header required")
    auth = AuthMiddleware(settings.jwt_secret)
    return await auth.validate_token(credentials.credentials)


# Purchase sub-router

purchase_router = APIRouter(
    prefix="/purchase",
    tags=["Purchase Flow"],
    dependencies=[Depends(get_current_user)],
)


@purchase_router.post(
    "/initiate",
    summary="Initiate end-to-end product purchase",
    response_description="Transaction summary with step statuses",
)
async def initiate_purchase(
    payload: Dict[str, Any],
    request: Request,
    user: Dict = Depends(get_current_user),
):
    """
    Run the full purchase saga in order:

    1. **TEP Store** — validate product & reserve stock (JWT auth)
    2. **Choice Bank** — KYC identity verification (senderKey auth)
    3. **M-Pesa** — STK Push payment to buyer's phone (OAuth2)
    4. **Wallet** — record payment and update ledger

    All steps participate in a saga: if any step fails the previous
    steps are compensated (reservations released, entries voided).
    """
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    correlation_id = getattr(request.state, "correlation_id", "unknown")

    logger.info(
        "Purchase initiated | user=%s | corr=%s",
        user.get("sub"),
        correlation_id,
    )

    result = await orchestrator.execute_purchase_flow(
        user_id=user.get("sub"),
        payload=payload,
        correlation_id=correlation_id,
    )
    return JSONResponse(content=result, status_code=202)


@purchase_router.get(
    "/status/{transaction_id}",
    summary="Query purchase transaction status",
)
async def purchase_status(transaction_id: str, request: Request):
    """Return the current status and step details for a transaction."""
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    return await orchestrator.get_transaction_status(transaction_id)


# Wallet sub-router

wallet_router = APIRouter(
    prefix="/wallet",
    tags=["Wallet"],
    dependencies=[Depends(get_current_user)],
)


@wallet_router.get(
    "/{user_id}",
    summary="Get wallet balance and transaction history",
)
async def get_wallet(user_id: str, request: Request, user: Dict = Depends(get_current_user)):
    """
    Returns the wallet balance (KES) and the 50 most recent ledger entries
    for `user_id`.  Users may only query their own wallet; admins may
    query any wallet.
    """
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    requester = user.get("sub")
    is_admin = "admin" in user.get("roles", [])

    if requester != user_id and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="You may only query your own wallet",
        )

    return await orchestrator.get_wallet(user_id)


# ── M-Pesa sub-router ─────────────────────────────────────────────────────────

mpesa_router = APIRouter(
    prefix="/mpesa",
    tags=["M-Pesa"],
)


@mpesa_router.post(
    "/callback",
    summary="Safaricom M-Pesa STK Push payment callback",
    include_in_schema=True,
)
async def mpesa_callback(payload: Dict[str, Any], request: Request):
    """
    Receives the asynchronous Safaricom payment notification after the
    customer approves or rejects the STK Push USSD prompt.

    **No bearer token required** — this endpoint must be reachable by
    Safaricom's servers. Restrict access via IP allowlist at your
    reverse proxy / WAF level (Safaricom IP ranges: 196.201.214.0/24).

    Responds with `{"ResultCode": 0, "ResultDesc": "Accepted"}` as
    required by the Daraja API specification.
    """
    orchestrator: PurchaseOrchestrator = request.app.state.orchestrator
    client_ip = request.client.host if request.client else "unknown"
    logger.info("M-Pesa callback received | ip=%s", client_ip)
    return await orchestrator.handle_mpesa_callback(payload)


# ── Admin sub-router ──────────────────────────────────────────────────────────

admin_router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
    dependencies=[Depends(get_current_user)],
)


@admin_router.get(
    "/lb/status",
    summary="Load balancer instance status",
)
async def lb_status(request: Request):
    """
    Returns per-instance metrics: health, active connections, total
    requests, error rate, average response time, and effective weight.
    """
    lb: LoadBalancer = request.app.state.load_balancer
    return {
        "strategy": lb._strategy,
        "instances": lb.get_detailed_status(),
        "summary": lb.get_service_health_summary(),
    }


@admin_router.post(
    "/lb/drain/{instance_id}",
    summary="Gracefully drain a service instance",
)
async def drain_instance(instance_id: str, request: Request):
    """
    Mark `instance_id` as draining so the load balancer stops sending
    new requests to it.  In-flight requests are allowed to complete.
    Use this before taking an instance offline for maintenance.
    """
    lb: LoadBalancer = request.app.state.load_balancer
    lb.drain_instance(instance_id)
    logger.info("Instance drain requested | id=%s", instance_id)
    return {"message": f"Instance '{instance_id}' is being drained", "instance_id": instance_id}


@admin_router.post(
    "/lb/restore/{instance_id}",
    summary="Restore a drained or unhealthy instance",
)
async def restore_instance(instance_id: str, request: Request):
    """
    Re-enable `instance_id` in the load balancer rotation (sets
    `is_draining=False` and `is_healthy=True`).
    """
    lb: LoadBalancer = request.app.state.load_balancer
    inst = lb._find_instance(instance_id)
    if not inst:
        raise HTTPException(status_code=404, detail=f"Instance '{instance_id}' not found")
    inst.is_draining = False
    inst.is_healthy = True
    logger.info("Instance restored | id=%s", instance_id)
    return {"message": f"Instance '{instance_id}' restored to rotation", "instance_id": instance_id}


@admin_router.get(
    "/circuit-breakers",
    summary="Circuit breaker states for all service instances",
)
async def circuit_breaker_status(request: Request):
    """
    Returns the state (CLOSED / OPEN / HALF_OPEN), failure count, and
    last-failure timestamp for every registered circuit breaker.
    """
    cb_registry: CircuitBreakerRegistry = request.app.state.circuit_breakers
    return cb_registry.get_all_statuses()


@admin_router.get(
    "/health/summary",
    summary="Aggregated health across all upstream services",
)
async def health_summary(request: Request):
    """
    Summarises how many instances are healthy, unhealthy, and draining
    for each registered upstream service.
    """
    lb: LoadBalancer = request.app.state.load_balancer
    return {
        "timestamp": time.time(),
        "services": lb.get_service_health_summary(),
    }


# ── Root ESBRouter — assembles all sub-routers ────────────────────────────────

class ESBRouter(APIRouter):
    """
    Top-level router that groups all domain sub-routers under /api/v1.

    Mount on the FastAPI app:
        from gateway.router import esb_router
        app.include_router(esb_router)
    """
    pass


esb_router = ESBRouter(prefix="/api")
esb_router.include_router(purchase_router)
esb_router.include_router(wallet_router)
esb_router.include_router(mpesa_router)
esb_router.include_router(admin_router)

