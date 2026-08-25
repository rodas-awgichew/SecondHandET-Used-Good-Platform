import hashlib
import hmac
import logging
import re
from decimal import Decimal
from typing import Optional
from urllib.parse import urlencode

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def _chapa_customization_text(value: str, max_length: int) -> str:
    """Keep customization fields within Chapa's accepted character set."""
    sanitized = re.sub(r"[^A-Za-z0-9_. -]", "", value)
    sanitized = re.sub(r"\s+", " ", sanitized).strip()
    return sanitized[:max_length]


def _normalize_chapa_phone(phone_number: Optional[str]) -> Optional[str]:
    """Return Chapa's Ethiopian local format, or omit unsupported numbers."""
    if not phone_number:
        return None

    digits = re.sub(r"\D", "", phone_number)
    if digits.startswith("251") and len(digits) == 12:
        digits = "0" + digits[3:]

    if len(digits) == 10 and digits.startswith(("07", "09")):
        return digits

    logger.warning("Omitting invalid Chapa phone number from checkout payload")
    return None


def _build_return_url(tx_ref: str) -> str:
    base_url = settings.CHAPA_RETURN_URL or f"{settings.FRONTEND_ORIGIN}/payment/success"
    separator = "&" if "?" in base_url else "?"
    return f"{base_url}{separator}{urlencode({'tx_ref': tx_ref})}"


class ChapaError(Exception):
    """Raised when Chapa's API rejects a request or is unreachable —
    callers decide what to do (fail the listing creation, mark payment
    failed, etc.), this just carries the reason."""


async def initialize_transaction(
    *,
    tx_ref: str,
    amount: Decimal,
    email: str,
    first_name: str,
    last_name: str,
    phone_number: Optional[str],
    title: str,
    description: str,
) -> str:
    """
    Returns the checkout_url the client should be redirected to. Raises
    ChapaError on any failure — the caller is responsible for deciding
    what state that leaves the listing/payment row in.
    """
    payload = {
        "amount": str(amount),  # Chapa's API expects amount as a string, not a number
        "currency": "ETB",
        "email": email,
        "first_name": first_name,
        "last_name": last_name,
        "tx_ref": tx_ref,
        "callback_url": settings.CHAPA_CALLBACK_URL
        or f"{settings.BACKEND_PUBLIC_URL}/api/v1/payments/chapa/webhook",
        "return_url": _build_return_url(tx_ref),
        "customization": {
            "title": _chapa_customization_text(title, 16),
            "description": _chapa_customization_text(description, 100),
        },
    }
    normalized_phone = _normalize_chapa_phone(phone_number)
    if normalized_phone:
        payload["phone_number"] = normalized_phone

    headers = {
        "Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                f"{settings.CHAPA_BASE_URL}/transaction/initialize", json=payload, headers=headers
            )
            response.raise_for_status()
            data = response.json()
    except httpx.HTTPStatusError as e:
        logger.error(f"Chapa initialize rejected: {e.response.status_code} {e.response.text}")
        raise ChapaError(f"Chapa rejected the payment request: {e.response.text}") from e
    except httpx.RequestError as e:
        logger.error(f"Failed to reach Chapa: {e}")
        raise ChapaError("Could not reach the payment provider — please try again") from e

    checkout_url = data.get("data", {}).get("checkout_url")
    if not checkout_url:
        logger.error(f"Chapa initialize succeeded but no checkout_url in response: {data}")
        raise ChapaError("Payment provider did not return a checkout link")

    return checkout_url


async def verify_transaction(tx_ref: str) -> dict:
    """
    Calls Chapa's own verify endpoint — the authoritative source of truth
    for a transaction's status. This is what /payments/verify calls
    server-side; it deliberately never trusts a status claim coming from
    the browser.
    """
    headers = {"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"}

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                f"{settings.CHAPA_BASE_URL}/transaction/verify/{tx_ref}", headers=headers
            )
            response.raise_for_status()
            return response.json()
    except httpx.HTTPStatusError as e:
        logger.error(f"Chapa verify rejected: {e.response.status_code} {e.response.text}")
        raise ChapaError(f"Could not verify payment: {e.response.text}") from e
    except httpx.RequestError as e:
        logger.error(f"Failed to reach Chapa for verification: {e}")
        raise ChapaError("Could not reach the payment provider to verify this payment") from e


def verify_webhook_signature(raw_body: bytes, signature: Optional[str]) -> bool:
    """
    HMAC-SHA256 of the RAW request body (not re-serialized JSON — that can
    reorder keys/whitespace and produce a different hash than what Chapa
    signed), keyed with the webhook secret configured in the Chapa
    dashboard. Constant-time comparison to avoid timing attacks.
    """
    if not signature or not settings.CHAPA_WEBHOOK_SECRET:
        return False

    expected = hmac.new(
        settings.CHAPA_WEBHOOK_SECRET.encode(), raw_body, hashlib.sha256
    ).hexdigest()

    return hmac.compare_digest(expected, signature)