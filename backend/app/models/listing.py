import enum
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Index, Integer, Numeric, String, Text
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import IDMixin, TimestampMixin


class Condition(str, enum.Enum):
    brand_new = "brand_new"
    lightly_used = "lightly_used"
    fair = "fair"


class ListingStatus(str, enum.Enum):
    active = "active"
    sold = "sold"
    flagged = "flagged"


class ListingTier(str, enum.Enum):
    basic = "basic"
    featured = "featured"


class ListingPaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"


class Listing(Base, IDMixin, TimestampMixin):
    __tablename__ = "listings"
    __table_args__ = (
        Index("ix_listings_city", "city"),
        Index("ix_listings_category_id", "category_id"),
        Index("ix_listings_price", "price"),
        Index("ix_listings_status", "status"),
    )

    seller_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE")
    )
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    price: Mapped[float] = mapped_column(Numeric(12, 2))
    condition: Mapped[Condition] = mapped_column(SAEnum(Condition, name="condition_enum"))
    category_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("categories.id")
    )
    city: Mapped[str] = mapped_column(String(120))
    neighborhood: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)
    # Populated only when category = "Other" — free-text note on what the
    # item actually is. Doesn't feed search/filter; it's a low-cost signal
    # for periodically reviewing what's showing up outside our fixed
    # taxonomy, so category coverage can be expanded from real data instead
    # of guessing.
    category_note: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    status: Mapped[ListingStatus] = mapped_column(
        SAEnum(ListingStatus, name="listing_status_enum"), default=ListingStatus.active
    )
    view_count: Mapped[int] = mapped_column(Integer, default=0)

    # Chosen (and paid for) at creation — no free tier.
    tier: Mapped[ListingTier] = mapped_column(SAEnum(ListingTier, name="listing_tier_enum"))

    # A listing only appears in public search once this is 'paid' 
    payment_status: Mapped[ListingPaymentStatus] = mapped_column(
        SAEnum(ListingPaymentStatus, name="listing_payment_status_enum"),
        default=ListingPaymentStatus.pending,
    )
    featured_until: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    seller: Mapped["User"] = relationship(back_populates="listings")
    category: Mapped["Category"] = relationship(back_populates="listings")
    images: Mapped[list["ListingImage"]] = relationship(
        back_populates="listing", cascade="all, delete-orphan"
    )
    favorites: Mapped[list["Favorite"]] = relationship(
        back_populates="listing", cascade="all, delete-orphan"
    )
