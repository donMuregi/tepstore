import logging
import time
from typing import Any, Dict, Optional

import httpx

from config.settings import settings
from gateway.load_balancer import LoadBalancer, ServiceInstance
from utils.circuit_breaker import CircuitBreakerRegistry, CircuitBreakerOpenError

logger = logging.getLogger("esb.tep_store")

SERVICE = "tep_store"


class TEPStoreClient:
    def __init__(self, lb: LoadBalancer, cb: CircuitBreakerRegistry):
        self._lb = lb
        self._cb = cb
        self._token: Optional[str] = None
        self._token_expiry: float = 0.0

    async def validate_and_reserve_product(
        self,
        product_id: str,
        quantity: int,
        user_id: str,
    ) -> Dict[str, Any]:
       
        product = await self._get_product(product_id)

        if product.get("stock", 0) < quantity:
            raise ValueError(
                f"Insufficient stock for product '{product_id}'. "
                f"Available: {product.get('stock')}, requested: {quantity}"
            )

        reservation = await self._reserve_product(product_id, quantity, user_id)
        product["reservation_id"] = reservation.get("reservation_id")
        return product

    async def release_reservation(self, product_id: str, user_id: str):
        token = await self._get_token()
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/products/{product_id}/reservation"
        await self._request(
            "DELETE", url, instance,
            headers=self._auth_headers(token),
            params={"user_id": user_id},
        )
        logger.info("Product reservation released | product=%s", product_id)

    async def _get_product(self, product_id: str) -> Dict:
        token = await self._get_token()
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/api/v1/products/{product_id}"
        return await self._request("GET", url, instance, headers=self._auth_headers(token))

    async def _reserve_product(
        self, product_id: str, quantity: int, user_id: str
    ) -> Dict:
        token = await self._get_token()
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/api/v1/products/{product_id}/reserve"
        return await self._request(
            "POST", url, instance,
            headers=self._auth_headers(token),
            json={"quantity": quantity, "user_id": user_id},
        )

    async def _get_token(self, force_refresh: bool = False) -> str:
        
        if not force_refresh and self._token and time.time() < self._token_expiry:
            return self._token

        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/auth/token"

        logger.debug("Fetching TEP Store JWT token...")
        data = await self._request(
            "POST", url, instance,
            json={
                "client_id": settings.tep_client_id,
                "client_secret": settings.tep_client_secret,
            },
        )

        self._token = data["access_token"]
        # Cache with 30-second safety buffer
        self._token_expiry = time.time() + data.get("expires_in", 3600) - 30
        logger.debug("TEP Store token cached, expires in %ds", data.get("expires_in", 3600))
        return self._token

    @staticmethod
    def _auth_headers(token: str) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }

    async def _request(
        self,
        method: str,
        url: str,
        instance: ServiceInstance,
        headers: Optional[Dict] = None,
        json: Optional[Dict] = None,
        params: Optional[Dict] = None,
        _retry_auth: bool = True,
    ) -> Dict:
        cb = self._cb.get(f"{SERVICE}:{instance.id}")
        start = time.perf_counter()

        async def _do():
            self._lb.record_request_start(instance)
            try:
                async with httpx.AsyncClient(timeout=settings.http_timeout) as client:
                    response = await client.request(
                        method, url,
                        headers=headers or {},
                        json=json,
                        params=params,
                    )

                    # Auto-refresh token on 401 and retry once
                    if response.status_code == 401 and _retry_auth:
                        logger.warning("TEP Store returned 401 — refreshing token")
                        new_token = await self._get_token(force_refresh=True)
                        new_headers = self._auth_headers(new_token)
                        return await self._request(
                            method, url, instance,
                            headers=new_headers, json=json, params=params,
                            _retry_auth=False,
                        )

                    response.raise_for_status()
                    return response.json()

            except (httpx.HTTPStatusError, httpx.RequestError) as exc:
                self._lb.record_request_end(instance, success=False, response_time=time.perf_counter() - start)
                raise
            else:
                self._lb.record_request_end(instance, success=True, response_time=time.perf_counter() - start)

        try:
            return await cb.call(_do)
        except CircuitBreakerOpenError:
            raise RuntimeError(f"TEP Store service is unavailable (circuit open): {url}")
