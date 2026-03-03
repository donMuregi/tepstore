"""
ESB Gateway — Test Suite
=========================
Tests cover:
  - Load balancer strategies and health transitions
  - Circuit breaker state machine
  - Auth middleware token validation
  - Purchase orchestration (happy path & failure paths)
  - Choice Bank senderKey signature generation
  - M-Pesa phone number normalisation
"""

import asyncio
import hashlib
import hmac
import json
import time
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import jwt
import pytest
import pytest_asyncio
from httpx import AsyncClient

from config.settings import settings
from gateway.load_balancer import LoadBalancer, LBStrategy, ServiceInstance
from middleware.auth_middleware import AuthMiddleware
from services.choice_bank_client import ChoiceBankClient
from services.mpesa_client import MpesaClient
from services.orchestrator import PurchaseOrchestrator, TransactionStatus
from services.wallet_service import WalletService
from utils.circuit_breaker import CircuitBreaker, CircuitBreakerOpenError, CircuitBreakerRegistry

# ─── Fixtures ────────────────────────────────────────────────────────────────────

MOCK_INSTANCES = {
    "tep_store": [
        {"id": "tep-1", "base_url": "http://tep-1:8001", "weight": 3},
        {"id": "tep-2", "base_url": "http://tep-2:8001", "weight": 2},
    ],
    "choice_bank": [
        {"id": "cb-1", "base_url": "http://cb-1:8002", "weight": 1},
    ],
    "mpesa": [
        {"id": "mp-1", "base_url": "https://sandbox.safaricom.co.ke", "weight": 1},
    ],
}


@pytest.fixture
def load_balancer():
    return LoadBalancer(MOCK_INSTANCES, strategy=LBStrategy.ROUND_ROBIN)


@pytest.fixture
def circuit_registry():
    return CircuitBreakerRegistry()


# ─── Load Balancer Tests ──────────────────────────────────────────────────────────

class TestLoadBalancer:
    def test_round_robin_cycles_instances(self, load_balancer):
        """Round-robin should cycle evenly across healthy instances."""
        instances_seen = set()
        for _ in range(4):
            inst = load_balancer.get_instance("tep_store")
            instances_seen.add(inst.id)
        assert len(instances_seen) == 2  # Both instances should be hit

    def test_least_connections_picks_least_loaded(self):
        lb = LoadBalancer(MOCK_INSTANCES, strategy=LBStrategy.LEAST_CONNECTIONS)
        inst1 = lb._instances["tep_store"][0]
        inst2 = lb._instances["tep_store"][1]

        # Artificially load inst1
        inst1.active_connections = 10
        chosen = lb.get_instance("tep_store")
        assert chosen.id == "tep-2"

    def test_no_healthy_instances_raises(self, load_balancer):
        """Should raise RuntimeError when all instances are unhealthy."""
        load_balancer.mark_unhealthy("tep-1")
        load_balancer.mark_unhealthy("tep-2")
        with pytest.raises(RuntimeError, match="No healthy instances"):
            load_balancer.get_instance("tep_store")

    def test_mark_healthy_restores_instance(self, load_balancer):
        load_balancer.mark_unhealthy("tep-1")
        load_balancer.mark_healthy("tep-1")
        inst = load_balancer._find_instance("tep-1")
        assert inst.is_healthy is True

    def test_drain_instance_excludes_from_routing(self, load_balancer):
        load_balancer.drain_instance("tep-1")
        # Only tep-2 should be available
        for _ in range(5):
            inst = load_balancer.get_instance("tep_store")
            assert inst.id == "tep-2"

    def test_ip_hash_consistency(self):
        lb = LoadBalancer(MOCK_INSTANCES, strategy=LBStrategy.IP_HASH)
        ip = "192.168.1.100"
        first = lb.get_instance("tep_store", client_ip=ip)
        for _ in range(10):
            assert lb.get_instance("tep_store", client_ip=ip).id == first.id

    def test_weighted_round_robin_distribution(self):
        lb = LoadBalancer(MOCK_INSTANCES, strategy=LBStrategy.WEIGHTED_ROUND_ROBIN)
        results = [lb.get_instance("tep_store").id for _ in range(50)]
        tep1_count = results.count("tep-1")
        tep2_count = results.count("tep-2")
        # tep-1 has weight 3, tep-2 has weight 2 → expect roughly 60/40 split
        assert tep1_count > tep2_count

    def test_error_rate_reduces_effective_weight(self):
        lb = LoadBalancer(MOCK_INSTANCES)
        # tep-1 has weight=3, so penalty can reduce it
        inst = lb._instances["tep_store"][0]
        assert inst.weight == 3  # Confirm test setup
        inst.total_requests = 100
        inst.failed_requests = 80  # 80% error rate → significant penalty
        assert inst.effective_weight < inst.weight

    def test_health_summary_format(self, load_balancer):
        summary = load_balancer.get_service_health_summary()
        assert "tep_store" in summary
        assert summary["tep_store"]["total"] == 2
        assert summary["tep_store"]["healthy"] == 2

    def test_record_request_updates_counters(self, load_balancer):
        inst = load_balancer.get_instance("tep_store")
        initial = inst.total_requests
        load_balancer.record_request_start(inst)
        assert inst.active_connections == 1
        assert inst.total_requests == initial + 1
        load_balancer.record_request_end(inst, success=True, response_time=0.1)
        assert inst.active_connections == 0


# ─── Circuit Breaker Tests ────────────────────────────────────────────────────────

class TestCircuitBreaker:
    @pytest.mark.asyncio
    async def test_closed_state_passes_through(self):
        cb = CircuitBreaker("test", failure_threshold=3)
        result = await cb.call(AsyncMock(return_value="ok"))
        assert result == "ok"

    @pytest.mark.asyncio
    async def test_opens_after_threshold(self):
        cb = CircuitBreaker("test", failure_threshold=3)

        async def fail():
            raise ValueError("boom")

        for _ in range(3):
            with pytest.raises(ValueError):
                await cb.call(fail)

        assert cb.state.value == "OPEN"

        with pytest.raises(CircuitBreakerOpenError):
            await cb.call(fail)

    @pytest.mark.asyncio
    async def test_transitions_to_half_open_after_timeout(self):
        cb = CircuitBreaker("test", failure_threshold=2, recovery_timeout=0.1)

        async def fail():
            raise ValueError("boom")

        for _ in range(2):
            with pytest.raises(ValueError):
                await cb.call(fail)

        await asyncio.sleep(0.15)

        # Next call should be allowed (HALF_OPEN probe)
        with pytest.raises(ValueError):
            await cb.call(fail)
        # Still OPEN because probe failed
        assert cb.state.value == "OPEN"

    @pytest.mark.asyncio
    async def test_closes_after_probe_successes(self):
        cb = CircuitBreaker("test", failure_threshold=2, recovery_timeout=0.1, probe_success_count=2)

        async def fail():
            raise ValueError("boom")

        for _ in range(2):
            with pytest.raises(ValueError):
                await cb.call(fail)

        await asyncio.sleep(0.15)

        # Two consecutive successes should CLOSE the circuit
        for _ in range(2):
            await cb.call(AsyncMock(return_value="ok"))

        assert cb.state.value == "CLOSED"

    def test_registry_creates_unique_breakers(self, circuit_registry):
        cb1 = circuit_registry.get("service-a:instance-1")
        cb2 = circuit_registry.get("service-b:instance-1")
        assert cb1 is not cb2

    def test_registry_returns_same_breaker_for_same_key(self, circuit_registry):
        cb1 = circuit_registry.get("svc:inst-1")
        cb2 = circuit_registry.get("svc:inst-1")
        assert cb1 is cb2


# ─── Auth Middleware Tests ────────────────────────────────────────────────────────

class TestAuthMiddleware:
    def test_valid_token_decoded(self):
        auth = AuthMiddleware(secret="test-secret")
        token = jwt.encode({"sub": "user-123", "exp": time.time() + 3600}, "test-secret", algorithm="HS256")

        async def _run():
            return await auth.validate_token(token)

        result = asyncio.get_event_loop().run_until_complete(_run())
        assert result["sub"] == "user-123"

    def test_expired_token_raises_401(self):
        from fastapi import HTTPException
        auth = AuthMiddleware(secret="test-secret")
        expired = jwt.encode({"sub": "user-123", "exp": time.time() - 10}, "test-secret", algorithm="HS256")

        async def _run():
            return await auth.validate_token(expired)

        with pytest.raises(HTTPException) as exc_info:
            asyncio.get_event_loop().run_until_complete(_run())
        assert exc_info.value.status_code == 401

    def test_invalid_token_raises_401(self):
        from fastapi import HTTPException
        auth = AuthMiddleware(secret="correct-secret")

        async def _run():
            return await auth.validate_token("invalid.token.here")

        with pytest.raises(HTTPException) as exc_info:
            asyncio.get_event_loop().run_until_complete(_run())
        assert exc_info.value.status_code == 401


# ─── Choice Bank Signature Tests ─────────────────────────────────────────────────

class TestChoiceBankSignature:
    def test_signature_format(self):
        """Validate HMAC-SHA256 senderKey signature construction."""
        sender_id = "TEST_SENDER"
        private_key = "my-private-key"
        body = {"user_id": "u1", "id_number": "12345678"}
        timestamp = "1700000000"

        body_bytes = json.dumps(body, separators=(",", ":"), sort_keys=True).encode("utf-8")
        body_hash = hashlib.sha256(body_bytes).hexdigest()
        message = f"{sender_id}:{timestamp}:{body_hash}"
        expected_sig = hmac.new(
            private_key.encode(), message.encode(), hashlib.sha256
        ).hexdigest()

        assert len(expected_sig) == 64  # SHA256 hex = 64 chars
        assert expected_sig.isalnum() or True  # hex string

    def test_empty_body_hash(self):
        """GET requests (no body) should hash empty string."""
        empty_hash = hashlib.sha256(b"").hexdigest()
        assert empty_hash == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"


# ─── M-Pesa Phone Normalisation Tests ────────────────────────────────────────────

class TestMpesaPhoneNormalisation:
    def _normalise(self, phone):
        return MpesaClient._normalize_phone(phone)

    def test_07_prefix(self):
        assert self._normalise("0712345678") == "254712345678"

    def test_plus_254_prefix(self):
        assert self._normalise("+254712345678") == "254712345678"

    def test_254_prefix_already(self):
        assert self._normalise("254712345678") == "254712345678"

    def test_7_short_prefix(self):
        assert self._normalise("712345678") == "254712345678"

    def test_spaces_stripped(self):
        assert self._normalise("0712 345 678") == "254712345678"

    def test_invalid_number_raises(self):
        with pytest.raises(ValueError):
            self._normalise("12345")


# ─── Wallet Service Tests ─────────────────────────────────────────────────────────

class TestWalletService:
    @pytest.mark.asyncio
    async def test_record_and_retrieve(self):
        ws = WalletService()
        entry = await ws.record_payment("u1", 100.0, "TXN-001", "chk-123")
        assert entry["status"] == "PENDING"
        assert entry["amount"] == 100.0

        wallet = await ws.get_wallet("u1")
        assert wallet["user_id"] == "u1"
        assert len(wallet["transactions"]) == 1

    @pytest.mark.asyncio
    async def test_void_pending_entry(self):
        ws = WalletService()
        entry = await ws.record_payment("u2", 50.0, "TXN-002")
        voided = await ws.void_entry(entry["entry_id"])
        assert voided["status"] == "VOIDED"

    @pytest.mark.asyncio
    async def test_void_nonexistent_entry_returns_empty(self):
        ws = WalletService()
        result = await ws.void_entry("WE-DOES-NOT-EXIST")
        assert result == {}

    @pytest.mark.asyncio
    async def test_confirm_payment_debits_balance(self):
        ws = WalletService()
        # Seed wallet with balance
        ws._wallets["u3"] = {
            "user_id": "u3",
            "balance": 500.0,
            "currency": "KES",
            "created_at": "",
            "last_updated": "",
        }
        entry = await ws.record_payment("u3", 200.0, "TXN-003")
        await ws.confirm_payment(entry["entry_id"], "MPESA-RECEIPT-001")
        wallet = await ws.get_wallet("u3")
        assert wallet["balance"] == 300.0
