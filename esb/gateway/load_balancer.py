import asyncio
import hashlib
import logging
import time
from dataclasses import dataclass, field
from enum import Enum
from threading import Lock
from typing import Dict, List, Optional

logger = logging.getLogger("esb.load_balancer")


class LBStrategy(str, Enum):
    ROUND_ROBIN = "round_robin"
    WEIGHTED_ROUND_ROBIN = "weighted_round_robin"
    LEAST_CONNECTIONS = "least_connections"
    IP_HASH = "ip_hash"


@dataclass
class ServiceInstance:
    id: str
    service: str           # e.g. "tep_store", "choice_bank", "mpesa"
    base_url: str
    weight: int = 1
    max_connections: int = 100
    active_connections: int = 0
    is_healthy: bool = True
    is_draining: bool = False
    total_requests: int = 0
    failed_requests: int = 0
    last_health_check: float = field(default_factory=time.time)
    response_time_avg: float = 0.0

    @property
    def error_rate(self) -> float:
        if self.total_requests == 0:
            return 0.0
        return self.failed_requests / self.total_requests

    @property
    def effective_weight(self) -> int:
        """Reduce weight dynamically based on error rate."""
        if not self.is_healthy or self.is_draining:
            return 0
        penalty = int(self.weight * self.error_rate * 0.5)
        return max(1, self.weight - penalty)


class LoadBalancer:
    """
    Multi-strategy load balancer with health-aware routing.

    `service_instances` format expected from settings:
    {
        "tep_store": [
            {"id": "tep-1", "base_url": "http://tep-store-1:8001", "weight": 3},
            {"id": "tep-2", "base_url": "http://tep-store-2:8001", "weight": 2},
        ],
        "choice_bank": [
            {"id": "cb-1",  "base_url": "http://choice-bank-1:8002", "weight": 1},
        ],
        "mpesa": [
            {"id": "mp-1",  "base_url": "https://sandbox.safaricom.co.ke", "weight": 1},
        ],
    }
    """

    def __init__(
        self,
        service_instances: Dict,
        strategy: LBStrategy = LBStrategy.LEAST_CONNECTIONS,
    ):
        self._strategy = strategy
        self._lock = Lock()
        self._rr_counters: Dict[str, int] = {}
        self._instances: Dict[str, List[ServiceInstance]] = {}

        for service, configs in service_instances.items():
            self._instances[service] = [
                ServiceInstance(
                    id=cfg["id"],
                    service=service,
                    base_url=cfg["base_url"].rstrip("/"),
                    weight=cfg.get("weight", 1),
                )
                for cfg in configs
            ]
            self._rr_counters[service] = 0
            logger.info(
                "Registered service '%s' with %d instance(s)", service, len(self._instances[service])
            )

    # Public interface

    def get_instance(
        self, service: str, client_ip: Optional[str] = None
    ) -> ServiceInstance:
        """Return the best instance for `service` using the configured strategy."""
        available = self._healthy(service)
        if not available:
            raise RuntimeError(f"No healthy instances available for service '{service}'")

        if self._strategy == LBStrategy.ROUND_ROBIN:
            return self._round_robin(service, available)
        elif self._strategy == LBStrategy.WEIGHTED_ROUND_ROBIN:
            return self._weighted_round_robin(service, available)
        elif self._strategy == LBStrategy.LEAST_CONNECTIONS:
            return self._least_connections(available)
        elif self._strategy == LBStrategy.IP_HASH:
            return self._ip_hash(available, client_ip or "0.0.0.0")
        else:
            return self._round_robin(service, available)

    def record_request_start(self, instance: ServiceInstance):
        with self._lock:
            instance.active_connections += 1
            instance.total_requests += 1

    def record_request_end(
        self,
        instance: ServiceInstance,
        success: bool,
        response_time: float,
    ):
        with self._lock:
            instance.active_connections = max(0, instance.active_connections - 1)
            if not success:
                instance.failed_requests += 1
            # Exponential moving average for response time
            alpha = 0.2
            instance.response_time_avg = (
                alpha * response_time + (1 - alpha) * instance.response_time_avg
            )

    def mark_healthy(self, instance_id: str):
        inst = self._find_instance(instance_id)
        if inst:
            inst.is_healthy = True
            inst.last_health_check = time.time()
            logger.info("Instance %s marked HEALTHY", instance_id)

    def mark_unhealthy(self, instance_id: str):
        inst = self._find_instance(instance_id)
        if inst:
            inst.is_healthy = False
            inst.last_health_check = time.time()
            logger.warning("Instance %s marked UNHEALTHY", instance_id)

    def drain_instance(self, instance_id: str):
        inst = self._find_instance(instance_id)
        if inst:
            inst.is_draining = True
            logger.info("Instance %s set to DRAINING", instance_id)

    def get_service_health_summary(self) -> Dict:
        summary = {}
        for service, instances in self._instances.items():
            healthy = sum(1 for i in instances if i.is_healthy and not i.is_draining)
            summary[service] = {
                "total": len(instances),
                "healthy": healthy,
                "unhealthy": len(instances) - healthy,
            }
        return summary

    def get_detailed_status(self) -> Dict:
        result = {}
        for service, instances in self._instances.items():
            result[service] = [
                {
                    "id": i.id,
                    "base_url": i.base_url,
                    "healthy": i.is_healthy,
                    "draining": i.is_draining,
                    "active_connections": i.active_connections,
                    "total_requests": i.total_requests,
                    "error_rate": round(i.error_rate, 4),
                    "avg_response_ms": round(i.response_time_avg * 1000, 2),
                    "effective_weight": i.effective_weight,
                }
                for i in instances
            ]
        return result

    def get_all_instances(self) -> List[ServiceInstance]:
        all_inst = []
        for instances in self._instances.values():
            all_inst.extend(instances)
        return all_inst

    def _healthy(self, service: str) -> List[ServiceInstance]:
        instances = self._instances.get(service, [])
        return [i for i in instances if i.is_healthy and not i.is_draining]

    def _round_robin(self, service: str, available: List[ServiceInstance]) -> ServiceInstance:
        with self._lock:
            idx = self._rr_counters[service] % len(available)
            self._rr_counters[service] = (idx + 1) % len(available)
        return available[idx]

    def _weighted_round_robin(
        self, service: str, available: List[ServiceInstance]
    ) -> ServiceInstance:
        """Smooth weighted round-robin (Nginx-style)."""
        with self._lock:
            total_weight = sum(i.effective_weight for i in available)
            if total_weight == 0:
                return available[0]
            for i in available:
                i._current_weight = getattr(i, "_current_weight", 0) + i.effective_weight
            chosen = max(available, key=lambda i: i._current_weight)
            chosen._current_weight -= total_weight
        return chosen

    def _least_connections(self, available: List[ServiceInstance]) -> ServiceInstance:
        return min(available, key=lambda i: i.active_connections / max(i.effective_weight, 1))

    def _ip_hash(self, available: List[ServiceInstance], client_ip: str) -> ServiceInstance:
        h = int(hashlib.md5(client_ip.encode()).hexdigest(), 16)
        return available[h % len(available)]

    def _find_instance(self, instance_id: str) -> Optional[ServiceInstance]:
        for instances in self._instances.values():
            for i in instances:
                if i.id == instance_id:
                    return i
        return None
