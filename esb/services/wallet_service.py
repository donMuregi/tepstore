import logging
import time
import uuid
from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional

logger = logging.getLogger("esb.wallet")


class EntryType(str, Enum):
    CREDIT = "CREDIT"
    DEBIT = "DEBIT"
    REVERSAL = "REVERSAL"


class EntryStatus(str, Enum):
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    VOIDED = "VOIDED"


class WalletService:
    
    def __init__(self):
        # { user_id: { balance: float, currency: str } }
        self._wallets: Dict[str, Dict] = {}
        # { entry_id: { ... } }
        self._entries: Dict[str, Dict] = {}

    async def record_payment(
        self,
        user_id: str,
        amount: float,
        transaction_id: str,
        mpesa_ref: Optional[str] = None,
        kyc_ref: Optional[str] = None,
    ) -> Dict[str, Any]:

        self._ensure_wallet(user_id)
        entry_id = f"WE-{uuid.uuid4().hex[:10].upper()}"

        entry = {
            "entry_id": entry_id,
            "user_id": user_id,
            "type": EntryType.DEBIT,
            "status": EntryStatus.PENDING,
            "amount": amount,
            "currency": "KES",
            "transaction_id": transaction_id,
            "mpesa_ref": mpesa_ref,
            "kyc_ref": kyc_ref,
            "created_at": datetime.utcnow().isoformat(),
            "confirmed_at": None,
        }
        self._entries[entry_id] = entry
        logger.info("Wallet entry created | entry=%s | user=%s | amount=%.2f KES", entry_id, user_id, amount)
        return entry

    async def confirm_payment(self, entry_id: str, mpesa_receipt: str) -> Dict:
        # Mark wallet entry as CONFIRMED after M-Pesa callback.
        entry = self._get_entry(entry_id)
        wallet = self._wallets[entry["user_id"]]

        entry["status"] = EntryStatus.CONFIRMED
        entry["confirmed_at"] = datetime.utcnow().isoformat()
        entry["mpesa_receipt"] = mpesa_receipt

        # Debit the wallet
        wallet["balance"] -= entry["amount"]
        wallet["last_updated"] = datetime.utcnow().isoformat()

        logger.info(
            "Wallet debited | entry=%s | amount=%.2f KES | balance=%.2f KES",
            entry_id, entry["amount"], wallet["balance"],
        )
        return entry

    async def void_entry(self, entry_id: str) -> Dict:
        
        entry = self._entries.get(entry_id)
        if not entry:
            logger.warning("Void requested for unknown entry: %s", entry_id)
            return {}

        if entry["status"] == EntryStatus.CONFIRMED:
            # Already confirmed — create a reversal instead
            return await self._create_reversal(entry)

        entry["status"] = EntryStatus.VOIDED
        entry["voided_at"] = datetime.utcnow().isoformat()
        logger.info("Wallet entry voided | entry=%s", entry_id)
        return entry

    async def get_wallet(self, user_id: str) -> Dict:
        # Return wallet balance and recent transaction history.
        self._ensure_wallet(user_id)
        wallet = self._wallets[user_id]
        history = [
            e for e in self._entries.values()
            if e["user_id"] == user_id
        ]
        history.sort(key=lambda x: x["created_at"], reverse=True)

        return {
            "user_id": user_id,
            "balance": wallet["balance"],
            "currency": wallet["currency"],
            "last_updated": wallet["last_updated"],
            "transactions": history[:50],  # Return latest 50
        }

    def _ensure_wallet(self, user_id: str):
        if user_id not in self._wallets:
            self._wallets[user_id] = {
                "user_id": user_id,
                "balance": 0.0,
                "currency": "KES",
                "created_at": datetime.utcnow().isoformat(),
                "last_updated": datetime.utcnow().isoformat(),
            }

    def _get_entry(self, entry_id: str) -> Dict:
        entry = self._entries.get(entry_id)
        if not entry:
            raise KeyError(f"Wallet entry not found: {entry_id}")
        return entry

    async def _create_reversal(self, original_entry: Dict) -> Dict:
        reversal_id = f"WE-REV-{uuid.uuid4().hex[:8].upper()}"
        reversal = {
            "entry_id": reversal_id,
            "user_id": original_entry["user_id"],
            "type": EntryType.REVERSAL,
            "status": EntryStatus.CONFIRMED,
            "amount": original_entry["amount"],
            "currency": "KES",
            "original_entry_id": original_entry["entry_id"],
            "created_at": datetime.utcnow().isoformat(),
        }
        self._entries[reversal_id] = reversal

        # Credit back
        wallet = self._wallets[original_entry["user_id"]]
        wallet["balance"] += original_entry["amount"]
        logger.info("Wallet reversal created | entry=%s", reversal_id)
        return reversal
