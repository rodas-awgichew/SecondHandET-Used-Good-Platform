import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.listing import Condition, ListingPaymentStatus, ListingStatus, ListingTier
from app.schemas.category import CategoryPublic


class ListingImagePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    url: str
    order: int


class ListingImageInput(BaseModel):
    """What the client sends after uploading directly to Cloudinary via the
    signed /uploads/signature flow. Both fields come straight back from
    Cloudinary's own upload response — public_id is what lets us delete the
    asset later (see ListingImage model comment)."""

    url: str
    public_id: str


class SellerSummary(BaseModel):
    """Minimal seller info shown on a listing — not the full UserPublic.
    A buyer browsing listings doesn't need the seller's email, for instance."""

    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    phone: str
    is_verified: bool
    avg_rating: Optional[float]


class ListingCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10)
    price: Decimal = Field(gt=0, decimal_places=2)
    condition: Condition
    category_id: uuid.UUID
    city: str = Field(min_length=2, max_length=120)
    neighborhood: Optional[str] = Field(default=None, max_length=120)
    address: Optional[str] = Field(default=None, max_length=250)
    category_note: Optional[str] = Field(
        default=None,
        max_length=200,
        description="Only meaningful when category is 'Other' — briefly describe what the item actually is.",
    )
    images: list[ListingImageInput] = Field(default_factory=list, max_length=10)
    # Required
    tier: ListingTier


class ListingUpdate(BaseModel):
    """All fields optional — this is a partial update (PATCH), not a full
    replacement. Only fields the client actually sends get changed."""

    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, min_length=10)
    price: Optional[Decimal] = Field(default=None, gt=0, decimal_places=2)
    condition: Optional[Condition] = None
    category_id: Optional[uuid.UUID] = None
    city: Optional[str] = Field(default=None, min_length=2, max_length=120)
    neighborhood: Optional[str] = Field(default=None, max_length=120)
    address: Optional[str] = Field(default=None, max_length=250)
    category_note: Optional[str] = Field(default=None, max_length=200)
    status: Optional[ListingStatus] = None


class ListingListItem(BaseModel):
    """Lighter-weight shape for the browse/search grid — one image (the
    cover), not the full gallery, and no description body."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    price: Decimal
    condition: Condition
    city: str
    status: ListingStatus
    created_at: datetime
    cover_image_url: Optional[str] = None
    # True only while featured_until is still in the future — computed by the endpoint, not stored directly, since "featured" is time-boxed.
    is_featured: bool = False


class ListingDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    price: Decimal
    condition: Condition
    city: str
    neighborhood: Optional[str]
    address: Optional[str]
    category_note: Optional[str]
    status: ListingStatus
    view_count: int
    created_at: datetime
    category: CategoryPublic
    seller: SellerSummary
    images: list[ListingImagePublic]
    is_featured: bool = False


class MyListingItem(BaseModel):
    """Used only on the seller's own dashboard — includes view_count, payment_status, and tier, and isn't filtered to active/paid-only"""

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
    cover_image_url: Optional[str] = None
    is_featured: bool = False


class PaginatedMyListings(BaseModel):
    items: list[MyListingItem]
    total: int
    page: int
    page_size: int


class PaginatedListings(BaseModel):
    items: list[ListingListItem]
    total: int
    page: int
    page_size: int
