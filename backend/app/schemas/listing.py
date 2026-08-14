import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.listing import Condition, ListingStatus
from app.schemas.category import CategoryPublic


class ListingImagePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    url: str
    order: int


class SellerSummary(BaseModel):
    """Minimal seller info shown on a listing """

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
    image_urls: list[str] = Field(default_factory=list, max_length=10)


class ListingUpdate(BaseModel):
    """All fields optional """

    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, min_length=10)
    price: Optional[Decimal] = Field(default=None, gt=0, decimal_places=2)
    condition: Optional[Condition] = None
    category_id: Optional[uuid.UUID] = None
    city: Optional[str] = Field(default=None, min_length=2, max_length=120)
    neighborhood: Optional[str] = Field(default=None, max_length=120)
    status: Optional[ListingStatus] = None


class ListingListItem(BaseModel):
    """Lighter-weight shape for the browse/search grid."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    price: Decimal
    condition: Condition
    city: str
    status: ListingStatus
    created_at: datetime
    cover_image_url: Optional[str] = None


class ListingDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    price: Decimal
    condition: Condition
    city: str
    neighborhood: Optional[str]
    status: ListingStatus
    view_count: int
    created_at: datetime
    category: CategoryPublic
    seller: SellerSummary
    images: list[ListingImagePublic]


class PaginatedListings(BaseModel):
    items: list[ListingListItem]
    total: int
    page: int
    page_size: int