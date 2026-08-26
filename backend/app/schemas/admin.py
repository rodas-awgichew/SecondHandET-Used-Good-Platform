import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.listing import Condition, ListingPaymentStatus, ListingStatus, ListingTier
from app.models.report import ReportStatus
from app.models.user import IDVerificationStatus
from app.models.payment import PaymentStatus


class AdminListingItem(BaseModel):
    """Unlike the public search grid or even the seller's own dashboard,
    this crosses seller boundaries and includes moderation-relevant
    context (open_report_count) plus payment/tier — an admin reviewing a
    flagged listing needs to know whether it was even paid for."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    price: Decimal
    condition: Condition
    city: str
    status: ListingStatus
    tier: ListingTier
    payment_status: ListingPaymentStatus
    view_count: int
    created_at: datetime
    seller_id: uuid.UUID
    seller_name: str
    seller_phone: str
    open_report_count: int


class PaginatedAdminListings(BaseModel):
    items: list[AdminListingItem]
    total: int
    page: int
    page_size: int


class AdminListingStatusUpdate(BaseModel):
    status: ListingStatus


class AdminReportItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    listing_id: Optional[uuid.UUID]
    listing_title: Optional[str]  # None if the listing was since deleted
    reporter_id: uuid.UUID
    reporter_name: str
    reason: str
    status: ReportStatus
    created_at: datetime


class PaginatedAdminReports(BaseModel):
    items: list[AdminReportItem]
    total: int
    page: int
    page_size: int


class AdminReportStatusUpdate(BaseModel):
    status: ReportStatus


class AdminUserItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    phone: str
    email: Optional[str]
    is_verified: bool
    id_verification_status: IDVerificationStatus
    national_id_number: Optional[str]
    national_id_photo_url: Optional[str]
    is_admin: bool
    is_banned: bool
    avg_rating: Optional[float]
    created_at: datetime


class PaginatedAdminUsers(BaseModel):
    items: list[AdminUserItem]
    total: int
    page: int
    page_size: int


class BanUserRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=255)


class IDVerificationDecision(BaseModel):
    decision: Literal["approve", "reject"]


class AdminPaymentItem(BaseModel):
    id: uuid.UUID
    tx_ref: str
    listing_id: Optional[uuid.UUID]
    listing_title: Optional[str]
    seller_name: Optional[str]
    tier: ListingTier
    amount: Decimal
    currency: str
    status: PaymentStatus
    created_at: datetime
    paid_at: Optional[datetime]


class PaginatedAdminPayments(BaseModel):
    items: list[AdminPaymentItem]
    total: int
    page: int
    page_size: int

