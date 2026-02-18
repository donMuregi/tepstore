import asyncio
import base64
import logging
import time
from datetime import datetime
from typing import Any, Dict, Optional

import httpx

from config.settings import settings
from gateway.load_balancer import LoadBalancer, ServiceInstance
from utils.circuit_breaker import CircuitBreakerRegistry, CircuitBreakerOpenError

logger = logging.getLogger("esb.mpesa")

SERVICE = "mpesa"


class MpesaClient:

    def __init__(self, lb: LoadBalancer, cb: CircuitBreakerRegistry):
        self._lb = lb
        self._cb = cb
        self._access_token: Optional[str] = None
        self._token_expiry: float = 0.0

    async def initiate_stk_push(
        self,
        phone_number: str,
        amount: int,
        account_reference: str,
        description: str,
    ) -> Dict[str, Any]:
       
        token = await self._get_access_token()
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/mpesa/stkpush/v1/processrequest"

        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        password = self._build_password(timestamp)
        phone = self._normalize_phone(phone_number)

        payload = {
            "BusinessShortCode": settings.mpesa_shortcode,
            "Password": password,
            "Timestamp": timestamp,
            "TransactionType": "CustomerPayBillOnline",
            "Amount": amount,
            "PartyA": phone,
            "PartyB": settings.mpesa_shortcode,
            "PhoneNumber": phone,
            "CallBackURL": settings.mpesa_callback_url,
            "AccountReference": account_reference,
            "TransactionDesc": description[:13],  # M-Pesa limit
        }

        response = await self._request(
            "POST", url, instance, token=token, json=payload
        )

        logger.info(
            "M-Pesa STK Push initiated | phone=%s | amount=%d KES | checkout=%s",
            phone, amount, response.get("CheckoutRequestID"),
        )
        return response

    async def query_stk_status(self, checkout_request_id: str) -> Dict[str, Any]:
        """Poll M-Pesa for STK Push transaction status."""
        token = await self._get_access_token()
        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/mpesa/stkpushquery/v1/query"
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")

        payload = {
            "BusinessShortCode": settings.mpesa_shortcode,
            "Password": self._build_password(timestamp),
            "Timestamp": timestamp,
            "CheckoutRequestID": checkout_request_id,
        }
        return await self._request("POST", url, instance, token=token, json=payload)

    # Password & Phone Helpers

    def _build_password(self, timestamp: str) -> str:
        raw = f"{settings.mpesa_shortcode}{settings.mpesa_passkey}{timestamp}"
        return base64.b64encode(raw.encode()).decode()

    @staticmethod
    def _normalize_phone(phone: str) -> str:

        phone = phone.strip().replace(" ", "").replace("-", "")
        if phone.startswith("+"):
            phone = phone[1:]
        if phone.startswith("07") or phone.startswith("01"):
            phone = "254" + phone[1:]
        if phone.startswith("7") or phone.startswith("1"):
            phone = "254" + phone
        if not phone.startswith("254") or len(phone) != 12:
            raise ValueError(f"Invalid Kenyan phone number format: {phone}")
        return phone

    # OAuth2 Token

    async def _get_access_token(self, force_refresh: bool = False) -> str:
        if not force_refresh and self._access_token and time.time() < self._token_expiry:
            return self._access_token

        instance = self._lb.get_instance(SERVICE)
        url = f"{instance.base_url}/oauth/v1/generate?grant_type=client_credentials"

        credentials = base64.b64encode(
            f"{settings.mpesa_consumer_key}:{settings.mpesa_consumer_secret}".encode()
        ).decode()

        logger.debug("Fetching M-Pesa OAuth token...")
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                url,
                headers={"Authorization": f"Basic {credentials}"},
            )
            resp.raise_for_status()
            data = resp.json()

        self._access_token = data["access_token"]
        self._token_expiry = time.time() + int(data.get("expires_in", 3600)) - 60
        logger.debug("M-Pesa OAuth token cached")
        return self._access_token

    # HTTP layer

    async def _request(
        self,
        method: str,
        url: str,
        instance: ServiceInstance,
        token: str,
        json: Optional[Dict] = None,
    ) -> Dict:
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }
        cb = self._cb.get(f"{SERVICE}:{instance.id}")
        start = time.perf_counter()

        async def _do():
            self._lb.record_request_start(instance)
            success = False
            try:
                async with httpx.AsyncClient(timeout=settings.http_timeout) as client:
                    response = await client.request(method, url, headers=headers, json=json)

                    # Retry with fresh token on 401
                    if response.status_code == 401:
                        new_token = await self._get_access_token(force_refresh=True)
                        return await self._request(method, url, instance, token=new_token, json=json)

                    response.raise_for_status()
                    success = True
                    return response.json()
            finally:
                self._lb.record_request_end(
                    instance, success=success, response_time=time.perf_counter() - start
                )

        try:
            return await cb.call(_do)
        except CircuitBreakerOpenError:
            raise RuntimeError(f"M-Pesa service unavailable (circuit open): {url}")
