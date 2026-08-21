import uuid
from decimal import Decimal

from pydantic import BaseModel

from app.models.listing import ListingTier
from app.models.payment import PaymentStatus


class PaymentInitiateResponse(BaseModel):
    """Returned right after listing creation — the frontend must redirect
    the browser to checkout_url immediately (e.g. window.location.href)."""

    listing_id: uuid.UUID
    tx_ref: str
    checkout_url: str
    amount: Decimal
    tier: ListingTier


class VerifyPaymentRequest(BaseModel):
    """Deliberately just tx_ref — no status field. the actual status always comes from calling Chapa's verify endpoint."""

    tx_ref: str


class VerifyPaymentResponse(BaseModel):
    status: PaymentStatus
    listing_id: uuid.UUID | None
    tx_ref: str