import asyncio
import logging
import random
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Deque, Dict, List, Optional

import httpx

from gateway.load_balancer import LoadBalancer, ServiceInstance

logger = logging.getLogger("esb.health_checker")

# Thresholds

# Mark unhealthy only after this many consecutive failures
UNHEALTHY_THRESHOLD: int = 2
# Restore to healthy only after this many consecutive successes
HEALTHY_THRESHOLD: int = 2
# Maximum jitter added to each interval (seconds)
MAX_JITTER: float = 3.0
# Keep this many recent probe results per instance
HISTORY_SIZE: int = 20

# Per-service health endpoint paths

SERVICE_HEALTH_PATHS: Dict[str, str] = {
    "tep_store":   "/health",
    "choice_bank": "/health",
    "mpesa":       "/health",   # Safaricom sandbox doesn't expose /health;
                                # override with MPESA_HEALTH_PATH env var if needed
}


@dataclass
class ProbeResult:
    # Single health probe outcome.
    
    instance_id: str
    timestamp: float
    success: bool
    status_code: Optional[int]
    latency_ms: float
    error: Optional[str]


@dataclass
class InstanceHealthState:
    # Tracks consecutive counts and ring-buffer history for one instance.
    instance_id: str
    consecutive_failures: int = 0
    consecutive_successes: int = 0
    history: Deque[ProbeResult] = field(
        default_factory=lambda: deque(maxlen=HISTORY_SIZE)
    )

    def record(self, result: ProbeResult) -> None:
        self.history.append(result)
        if result.success:
            self.consecutive_successes += 1
            self.consecutive_failures = 0
        else:
            self.consecutive_failures += 1
            self.consecutive_successes = 0


class HealthChecker:
    """
    Polls all service instances registered in the load balancer and
    updates their `is_healthy` flag based on consecutive-probe outcomes.

    Parameters
    ----------
    lb : LoadBalancer
        The shared load balancer whose instance health flags are updated.
    timeout : float
        HTTP timeout per probe (seconds).
    """

    def __init__(self, lb: LoadBalancer, timeout: float = 5.0) -> None:
        self._lb = lb
        self._timeout = timeout
        self._states: Dict[str, InstanceHealthState] = {}
        self._running: bool = False

    # ── Public API ────────────────────────────────────────────────────────────

    async def run_health_checks(self, interval: int = 15) -> None:
        """
        Continuous health-check loop.  Runs until the task is cancelled.
        Called from the FastAPI lifespan context.
        """
        self._running = True
        logger.info(
            "Health checker started | interval=%ds | unhealthy_threshold=%d | healthy_threshold=%d",
            interval,
            UNHEALTHY_THRESHOLD,
            HEALTHY_THRESHOLD,
        )
        while self._running:
            await asyncio.sleep(interval + random.uniform(0, MAX_JITTER))
            await self._probe_all()

    async def check_now(self, instance_id: str) -> Optional[ProbeResult]:
        """
        Force an immediate health probe for a single instance.
        Returns the ProbeResult or None if the instance is not found.
        """
        instance = self._lb._find_instance(instance_id)
        if not instance:
            logger.warning("check_now: instance '%s' not found", instance_id)
            return None
        return await self._check(instance)

    def get_history(self, instance_id: str) -> List[dict]:
        """Return recent probe history for `instance_id` as serialisable dicts."""
        state = self._states.get(instance_id)
        if not state:
            return []
        return [
            {
                "timestamp":   r.timestamp,
                "success":     r.success,
                "status_code": r.status_code,
                "latency_ms":  round(r.latency_ms, 2),
                "error":       r.error,
            }
            for r in reversed(state.history)  # newest first
        ]

    def get_all_history(self) -> Dict[str, List[dict]]:
        """Return recent probe history for every tracked instance."""
        return {iid: self.get_history(iid) for iid in self._states}

    def stop(self) -> None:
        """Signal the run loop to stop after the current sleep."""
        self._running = False

    # ── Internal helpers ──────────────────────────────────────────────────────

    async def _probe_all(self) -> None:
        """Probe all instances concurrently."""
        instances = self._lb.get_all_instances()
        if not instances:
            return
        tasks = [self._check(inst) for inst in instances]
        await asyncio.gather(*tasks, return_exceptions=True)

    async def _check(self, instance: ServiceInstance) -> ProbeResult:
        """Perform a single HTTP GET health probe and update LB state."""
        path = SERVICE_HEALTH_PATHS.get(instance.service, "/health")
        url = f"{instance.base_url}{path}"
        start = time.perf_counter()
        status_code: Optional[int] = None
        error: Optional[str] = None
        success = False

        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.get(url, follow_redirects=False)
            status_code = resp.status_code
            # Treat 2xx and 3xx as healthy; 4xx may indicate misconfiguration
            # but the service is reachable; 5xx means the service is degraded.
            success = status_code < 500

        except httpx.TimeoutException:
            error = "timeout"
        except httpx.ConnectError:
            error = "connection_refused"
        except Exception as exc:
            error = type(exc).__name__

        latency_ms = (time.perf_counter() - start) * 1000

        result = ProbeResult(
            instance_id=instance.id,
            timestamp=time.time(),
            success=success,
            status_code=status_code,
            latency_ms=latency_ms,
            error=error,
        )

        # Retrieve or create per-instance state tracker
        state = self._states.setdefault(
            instance.id, InstanceHealthState(instance_id=instance.id)
        )
        was_healthy = instance.is_healthy
        state.record(result)

        # ── apply threshold logic ─────────────────────────────────────────────
        if success and state.consecutive_successes >= HEALTHY_THRESHOLD and not was_healthy:
            self._lb.mark_healthy(instance.id)
            logger.info(
                "Instance RECOVERED | id=%s | latency=%.0fms | consecutive_ok=%d",
                instance.id,
                latency_ms,
                state.consecutive_successes,
            )

        elif not success and state.consecutive_failures >= UNHEALTHY_THRESHOLD and was_healthy:
            self._lb.mark_unhealthy(instance.id)
            logger.error(
                "Instance UNHEALTHY | id=%s | error=%s | status=%s | consecutive_fail=%d",
                instance.id,
                error or "-",
                status_code or "-",
                state.consecutive_failures,
            )

        else:
            # Log individual probe outcome at DEBUG to avoid noise
            logger.debug(
                "Probe | id=%s | ok=%s | status=%s | latency=%.0fms | err=%s",
                instance.id,
                success,
                status_code or "-",
                latency_ms,
                error or "-",
            )

        return result

