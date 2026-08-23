import enum
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, String, false
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import IDMixin, TimestampMixin


class IDVerificationStatus(str, enum.Enum):
    not_submitted = "not_submitted"
    pending = "pending"
    verified = "verified"
    rejected = "rejected"


class User(Base, IDMixin, TimestampMixin):
    __tablename__ = "users"

    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255))

    password_changed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # `is_verified` is the single flag the frontend reads to show a badge.
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    id_verification_status: Mapped[IDVerificationStatus] = mapped_column(
        SAEnum(IDVerificationStatus, name="id_verification_status_enum"),
        default=IDVerificationStatus.not_submitted,
        server_default=IDVerificationStatus.not_submitted.value,
    )
    national_id_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    national_id_photo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    avg_rating: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # OAuth fields
    oauth_provider: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    oauth_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    oauth_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # No API endpoint anywhere sets this to True on any account, The only way to grant it is scripts/make_admin.py run directly against the database 
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    # Ban, not delete — deleting a user would cascade-erase the ratings, reports, and listing history 
    is_banned: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    banned_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    banned_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    listings: Mapped[list["Listing"]] = relationship(back_populates="seller")
    favorites: Mapped[list["Favorite"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
