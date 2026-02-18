import asyncio
import logging
import time
import uuid
from datetime import datetime
from enum import Enum
from typing import Any, Dict, Optional

from gateway.load_balancer import LoadBalancer
from services.tep_store_client import TEPStoreClient
from services.choice_bank_client import ChoiceBankClient
from services.mpesa_client import MpesaClient
from services.wallet_service import WalletService
from utils.circuit_breaker import CircuitBreakerRegistry

logger = logging.getLogger("esb.orchestrator")


class TransactionStatus(str, Enum):
    INITIATED = "INITIATED"
    PRODUCT_VALIDATED = "PRODUCT_VALIDATED"
    KYC_PASSED = "KYC_PASSED"
    KYC_FAILED = "KYC_FAILED"
    PAYMENT_PENDING = "PAYMENT_PENDING"
    PAYMENT_CONFIRMED = "PAYMENT_CONFIRMED"
    PAYMENT_FAILED = "PAYMENT_FAILED"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    ROLLEDBACK = "ROLLEDBACK"


class PurchaseOrchestrator:

    def __init__(
        self,
        load_balancer: LoadBalancer,
        circuit_breakers: CircuitBreakerRegistry,
    ):
        self._lb = load_balancer
        self._cb = circuit_breakers
        self._transactions: Dict[str, Dict] = {}  # Replace with Redis in prod

        self._tep = TEPStoreClient(load_balancer, circuit_breakers)
        self._bank = ChoiceBankClient(load_balancer, circuit_breakers)
        self._mpesa = MpesaClient(load_balancer, circuit_breakers)
        self._wallet = WalletService()

    async def execute_purchase_flow(
        self,
        user_id: str,
        payload: Dict[str, Any],
        correlation_id: str,
    ) -> Dict[str, Any]:
       
        transaction_id = f"TXN-{uuid.uuid4().hex[:12].upper()}"
        started_at = datetime.utcnow().isoformat()

        txn = {
            "transaction_id": transaction_id,
            "correlation_id": correlation_id,
            "user_id": user_id,
            "status": TransactionStatus.INITIATED,
            "started_at": started_at,
            "steps": [],
            "product": None,
            "kyc_reference": None,
            "mpesa_checkout_id": None,
            "wallet_entry_id": None,
            "error": None,
        }
        self._transactions[transaction_id] = txn

        logger.info(" Purchase process started | txn=%s | user=%s", transaction_id, user_id)

        try:
            # Step 1: TEP Store — Validate & Reserve Product
            product_id = payload.get("product_id")
            quantity = payload.get("quantity", 1)

            product = await self._step_validate_product(txn, product_id, quantity, user_id)

            # Step 2: Choice Bank — KYC Verification
            await self._step_kyc_verification(txn, user_id, payload)

            # Step 3: M-Pesa — STK Push
            phone = payload.get("phone_number")
            amount = product["price"] * quantity
            await self._step_mpesa_payment(txn, user_id, phone, amount, product_id, transaction_id)

            # Step 4: Wallet — Record Payment
            await self._step_wallet_update(txn, user_id, amount, transaction_id)

            txn["status"] = TransactionStatus.COMPLETED
            logger.info("Purchase saga COMPLETED | txn=%s", transaction_id)

        except Exception as exc:
            logger.error("Purchase saga FAILED | txn=%s | error=%s", transaction_id, exc)
            txn["error"] = str(exc)
            txn["status"] = TransactionStatus.FAILED
            await self._rollback(txn)

        return self._serialize_transaction(txn)

    async def _step_validate_product(
        self, txn: Dict, product_id: str, quantity: int, user_id: str
    ) -> Dict:
        step = {"name": "tep_product_validation", "started_at": time.time()}
        try:
            product = await self._tep.validate_and_reserve_product(
                product_id=product_id,
                quantity=quantity,
                user_id=user_id,
            )
            txn["product"] = product
            txn["status"] = TransactionStatus.PRODUCT_VALIDATED
            step.update({"status": "success", "duration_ms": _elapsed(step)})
            logger.info("Product validated | product_id=%s | price=%.2f", product_id, product["price"])
            return product
        except Exception as e:
            step.update({"status": "failed", "error": str(e), "duration_ms": _elapsed(step)})
            raise RuntimeError(f"TEP Store product validation failed: {e}") from e
        finally:
            txn["steps"].append(step)

    async def _step_kyc_verification(
        self, txn: Dict, user_id: str, payload: Dict
    ) -> Dict:
        step = {"name": "choice_bank_kyc", "started_at": time.time()}
        try:
            kyc_result = await self._bank.verify_kyc(
                user_id=user_id,
                id_number=payload.get("national_id"),
                full_name=payload.get("full_name"),
                phone=payload.get("phone_number"),
            )
            if not kyc_result.get("cleared", False):
                txn["status"] = TransactionStatus.KYC_FAILED
                raise RuntimeError(
                    f"KYC failed: {kyc_result.get('reason', 'Identity not verified')}"
                )
            txn["kyc_reference"] = kyc_result.get("reference")
            txn["status"] = TransactionStatus.KYC_PASSED
            step.update({"status": "success", "duration_ms": _elapsed(step), "reference": kyc_result.get("reference")})
            logger.info("KYC PASSED | user=%s | ref=%s", user_id, kyc_result.get("reference"))
            return kyc_result
        except RuntimeError:
            raise
        except Exception as e:
            step.update({"status": "failed", "error": str(e), "duration_ms": _elapsed(step)})
            raise RuntimeError(f"Choice Bank KYC verification failed: {e}") from e
        finally:
            txn["steps"].append(step)

    async def _step_mpesa_payment(
        self,
        txn: Dict,
        user_id: str,
        phone: str,
        amount: float,
        product_id: str,
        transaction_id: str,
    ):
        step = {"name": "mpesa_stk_push", "started_at": time.time()}
        try:
            stk_response = await self._mpesa.initiate_stk_push(
                phone_number=phone,
                amount=int(amount),
                account_reference=transaction_id,
                description=f"Purchase {product_id}",
            )
            txn["mpesa_checkout_id"] = stk_response.get("CheckoutRequestID")
            txn["status"] = TransactionStatus.PAYMENT_PENDING
            step.update({
                "status": "pending",
                "checkout_id": stk_response.get("CheckoutRequestID"),
                "duration_ms": _elapsed(step),
            })
            logger.info(
                "M-Pesa STK Push sent | phone=%s | amount=%d | checkout=%s",
                phone, amount, stk_response.get("CheckoutRequestID"),
            )
        except Exception as e:
            step.update({"status": "failed", "error": str(e), "duration_ms": _elapsed(step)})
            raise RuntimeError(f"M-Pesa STK Push failed: {e}") from e
        finally:
            txn["steps"].append(step)

    async def _step_wallet_update(
        self, txn: Dict, user_id: str, amount: float, transaction_id: str
    ):
        step = {"name": "wallet_update", "started_at": time.time()}
        try:
            wallet_entry = await self._wallet.record_payment(
                user_id=user_id,
                amount=amount,
                transaction_id=transaction_id,
                mpesa_ref=txn.get("mpesa_checkout_id"),
                kyc_ref=txn.get("kyc_reference"),
            )
            txn["wallet_entry_id"] = wallet_entry.get("entry_id")
            step.update({"status": "success", "entry_id": wallet_entry.get("entry_id"), "duration_ms": _elapsed(step)})
            logger.info("Wallet updated | user=%s | amount=%.2f", user_id, amount)
        except Exception as e:
            step.update({"status": "failed", "error": str(e), "duration_ms": _elapsed(step)})
            raise RuntimeError(f"Wallet update failed: {e}") from e
        finally:
            txn["steps"].append(step)

    async def _rollback(self, txn: Dict):
        logger.warning("Rolling back saga | txn=%s", txn["transaction_id"])
        txn["status"] = TransactionStatus.ROLLEDBACK

        # Reverse product reservation if TEP step succeeded
        if txn.get("product"):
            try:
                await self._tep.release_reservation(
                    product_id=txn["product"]["product_id"],
                    user_id=txn["user_id"],
                )
                logger.info("↩️  Product reservation released")
            except Exception as e:
                logger.error("Failed to release product reservation: %s", e)

        # Void wallet entry if created
        if txn.get("wallet_entry_id"):
            try:
                await self._wallet.void_entry(txn["wallet_entry_id"])
                logger.info("↩️  Wallet entry voided")
            except Exception as e:
                logger.error("Failed to void wallet entry: %s", e)

    async def handle_mpesa_callback(self, payload: Dict) -> Dict:
        body = payload.get("Body", {}).get("stkCallback", {})
        checkout_id = body.get("CheckoutRequestID")
        result_code = body.get("ResultCode")

        # Find transaction by checkout ID
        txn = next(
            (t for t in self._transactions.values() if t.get("mpesa_checkout_id") == checkout_id),
            None,
        )
        if not txn:
            logger.warning("Callback for unknown checkout: %s", checkout_id)
            return {"ResultCode": 0, "ResultDesc": "Accepted"}

        if result_code == 0:
            txn["status"] = TransactionStatus.PAYMENT_CONFIRMED
            # Extract M-Pesa receipt number
            items = body.get("CallbackMetadata", {}).get("Item", [])
            receipt = next((i["Value"] for i in items if i["Name"] == "MpesaReceiptNumber"), None)
            txn["mpesa_receipt"] = receipt
            logger.info(
                "✅ M-Pesa payment confirmed | txn=%s | receipt=%s",
                txn["transaction_id"], receipt,
            )
        else:
            txn["status"] = TransactionStatus.PAYMENT_FAILED
            txn["error"] = body.get("ResultDesc", "Payment failed")
            await self._rollback(txn)

        return {"ResultCode": 0, "ResultDesc": "Accepted"}

    async def get_transaction_status(self, transaction_id: str) -> Dict:
        txn = self._transactions.get(transaction_id)
        if not txn:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Transaction not found")
        return self._serialize_transaction(txn)

    async def get_wallet(self, user_id: str) -> Dict:
        return await self._wallet.get_wallet(user_id)

    def _serialize_transaction(self, txn: Dict) -> Dict:
        return {
            "transaction_id": txn["transaction_id"],
            "correlation_id": txn["correlation_id"],
            "status": txn["status"],
            "started_at": txn["started_at"],
            "product": txn.get("product"),
            "kyc_reference": txn.get("kyc_reference"),
            "mpesa_checkout_id": txn.get("mpesa_checkout_id"),
            "mpesa_receipt": txn.get("mpesa_receipt"),
            "wallet_entry_id": txn.get("wallet_entry_id"),
            "steps": txn.get("steps", []),
            "error": txn.get("error"),
        }


def _elapsed(step: Dict) -> float:
    return round((time.time() - step["started_at"]) * 1000, 2)
