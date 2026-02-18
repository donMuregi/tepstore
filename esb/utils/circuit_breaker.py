import asyncio
import logging
import time
from enum import Enum
from threading import Lock
from typing import Callable, Dict

logger = logging.getLogger("esb.circuit_breaker")


class CircuitState(str, Enum):
    CLOSED = "CLOSED"
    OPEN = "OPEN"
    HALF_OPEN = "HALF_OPEN"


class CircuitBreakerOpenError(Exception):
    # Raised when a request is rejected because the circuit is OPEN.
    pass


class CircuitBreaker:
    def __init__(
        self,
        name: str,
        failure_threshold: int = 5,
        recovery_timeout: float = 30.0,
        probe_success_count: int = 2,
        failure_window: float = 60.0,
    ):
        self.name = name
        self._failure_threshold = failure_threshold
        self._recovery_timeout = recovery_timeout
        self._probe_success_count = probe_success_count
        self._failure_window = failure_window

        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._last_failure_time: float = 0
        self._opened_at: float = 0
        self._lock = Lock()

    @property
    def state(self) -> CircuitState:
        return self._state

    async def call(self, func: Callable):
        # Execute `func` through the circuit breaker.
        with self._lock:
            self._maybe_transition()

            if self._state == CircuitState.OPEN:
                remaining = self._recovery_timeout - (time.time() - self._opened_at)
                raise CircuitBreakerOpenError(
                    f"Circuit '{self.name}' is OPEN. Retry in {remaining:.0f}s."
                )

        try:
            result = await func()
            self._on_success()
            return result
        except CircuitBreakerOpenError:
            raise
        except Exception as exc:
            self._on_failure()
            raise

    def _on_success(self):
        with self._lock:
            if self._state == CircuitState.HALF_OPEN:
                self._success_count += 1
                if self._success_count >= self._probe_success_count:
                    self._transition(CircuitState.CLOSED)
            else:
                # Reset failure count on success in CLOSED state
                self._failure_count = 0

    def _on_failure(self):
        with self._lock:
            self._failure_count += 1
            self._last_failure_time = time.time()

            if self._state == CircuitState.HALF_OPEN:
                self._transition(CircuitState.OPEN)
            elif (
                self._state == CircuitState.CLOSED
                and self._failure_count >= self._failure_threshold
            ):
                self._transition(CircuitState.OPEN)

    def _maybe_transition(self):
        # Check if OPEN circuit should move to HALF_OPEN.
        if (
            self._state == CircuitState.OPEN
            and time.time() - self._opened_at >= self._recovery_timeout
        ):
            self._transition(CircuitState.HALF_OPEN)

    def _transition(self, new_state: CircuitState):
        old_state = self._state
        self._state = new_state

        if new_state == CircuitState.OPEN:
            self._opened_at = time.time()
            self._success_count = 0
            logger.warning(
                "Circuit '%s' OPENED (failures: %d)", self.name, self._failure_count
            )
        elif new_state == CircuitState.HALF_OPEN:
            self._success_count = 0
            logger.info("Circuit '%s' HALF-OPEN — probing...", self.name)
        elif new_state == CircuitState.CLOSED:
            self._failure_count = 0
            self._success_count = 0
            logger.info("Circuit '%s' CLOSED — service recovered", self.name)
    def get_status(self) -> Dict:
        return {
            "name": self.name,
            "state": self._state,
            "failure_count": self._failure_count,
            "success_count": self._success_count,
            "last_failure": self._last_failure_time,
            "opened_at": self._opened_at,
        }


class CircuitBreakerRegistry:
    
    def __init__(self):
        self._breakers: Dict[str, CircuitBreaker] = {}
        self._lock = Lock()

    def get(self, key: str) -> CircuitBreaker:
        with self._lock:
            if key not in self._breakers:
                self._breakers[key] = CircuitBreaker(
                    name=key,
                    failure_threshold=5,
                    recovery_timeout=30.0,
                    probe_success_count=2,
                )
            return self._breakers[key]

    def get_all_statuses(self) -> Dict:
        return {k: v.get_status() for k, v in self._breakers.items()}
