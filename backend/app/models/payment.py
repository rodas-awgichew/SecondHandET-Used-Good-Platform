import enum
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Numeric, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import IDMixin, TimestampMixin
from app.models.listing import ListingTier


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    success = "success"
    failed = "failed"


class Payment(Base, IDMixin, TimestampMixin):
    __tablename__ = "payments"

    # SET NULL, not CASCADE, on both FKs — a payment record is a financial audit trail. If the listing or user is later deleted, the fact that this transaction happened (amount, tier, timestamp, tx_ref) should still exist;
    listing_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("listings.id", ondelete="SET NULL"), nullable=True
    )
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Our own generated reference, sent to Chapa as tx_ref and used to look up this row again from both the webhook and the manual verify call.
    tx_ref: Mapped[str] = mapped_column(String(100), unique=True, index=True) 
    chapa_ref_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    tier: Mapped[ListingTier] = mapped_column(SAEnum(ListingTier, name="listing_tier_enum"))
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), default="ETB")

    status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(PaymentStatus, name="payment_status_enum"), default=PaymentStatus.pending
    )
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)