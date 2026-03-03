import hashlib
import hmac
import json
import logging
import time
from typing import Any, Dict, Optional

import httpx

from config.settings import settings
from gateway.load_balancer import LoadBalancer, ServiceInstance
from utils.circuit_breaker import CircuitBreakerRegistry, CircuitBreakerOpenError

logger = logging.getLogger("esb.choice_bank")

SERVICE = "choice_bank"


class ChoiceBankClient:
    def __init__(self, lb: LoadBalancer, cb: CircuitBreakerRegistry):
        self._lb = lb
        self._cb = cb
        self._sender_id: str = settings.choice_bank_sender_id
        self._private_key: str = settings.choice_bank_private_key

    async def verify_kyc(
        self,
        user_id: str,
        id_number: str,
        full_name: str,
        phone: str,
    ) -> Dict[str, Any]:
        
        instance = self._lb.get_instance(SERVICE)
        # url = f"{instance.base_url}/api/v1/kyc/verify"
        url = f"{instance.base_url}/onboarding/submitOnboardingRequest"
        body = {
            "user_id": user_id,
            "id_number": id_number,
            "full_name": full_name,
            "phone": phone,
            "channel": "PURCHASE",
        }
        return await self._request("POST", url, instance, body=body)

    async def get_kyc_status(self, reference: str) -> Dict[str, Any]:
        """GET /kyc/status/{reference} — poll KYC result."""
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/api/v1/kyc/status/{reference}"
        return await self._request("GET", url, instance)


    def _build_auth_headers(
        self, body: Optional[Dict] = None
    ) -> Dict[str, str]:

        timestamp = str(int(time.time()))

        if body:
            body_bytes = json.dumps(body, separators=(",", ":"), sort_keys=True).encode("utf-8")
        else:
            body_bytes = b""

        body_hash = hashlib.sha256(body_bytes).hexdigest()
        message = f"{self._sender_id}:{timestamp}:{body_hash}"

        signature = hmac.new(
            self._private_key.encode("utf-8"),
            message.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        return {
            "X-Sender-ID": self._sender_id,
            "X-Timestamp": timestamp,
            "X-Signature": signature,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def _request(
        self,
        method: str,
        url: str,
        instance: ServiceInstance,
        body: Optional[Dict] = None,
    ) -> Dict:
        headers = self._build_auth_headers(body)
        cb = self._cb.get(f"{SERVICE}:{instance.id}")
        start = time.perf_counter()

        async def _do():
            self._lb.record_request_start(instance)
            success = False
            try:
                async with httpx.AsyncClient(timeout=settings.http_timeout) as client:
                    response = await client.request(
                        method, url,
                        headers=headers,
                        content=json.dumps(body, separators=(",", ":"), sort_keys=True).encode()
                        if body else None,
                    )

                    if response.status_code == 403:
                        logger.error(
                            "Choice Bank auth FAILED — check sender_id and private_key. "
                            "url=%s status=403", url
                        )
                        raise PermissionError(
                            "Choice Bank authentication failed. "
                            "Verify CHOICE_BANK_SENDER_ID and CHOICE_BANK_PRIVATE_KEY."
                        )

                    response.raise_for_status()
                    success = True
                    return response.json()

            except (httpx.HTTPStatusError, httpx.RequestError) as exc:
                logger.error("Choice Bank request failed | url=%s | %s", url, exc)
                raise
            finally:
                self._lb.record_request_end(
                    instance, success=success, response_time=time.perf_counter() - start
                )

        try:
            return await cb.call(_do)
        except CircuitBreakerOpenError:
            raise RuntimeError(f"Choice Bank service is unavailable (circuit open): {url}")
