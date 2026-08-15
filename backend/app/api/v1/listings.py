import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.category import Category
from app.models.listing import Condition, Listing, ListingStatus
from app.models.listing_image import ListingImage
from app.models.user import User
from app.schemas.listing import (
    ListingCreate,
    ListingDetail,
    ListingListItem,
    ListingUpdate,
    PaginatedListings,
)

router = APIRouter()


async def _get_owned_listing(listing_id: uuid.UUID, current_user: User, db: AsyncSession) -> Listing:
    """Shared by PATCH and DELETE — fetches the listing and enforces
    ownership in one place so the two routes can't drift out of sync."""
    result = await db.execute(select(Listing).where(Listing.id == listing_id))
    listing = result.scalar_one_or_none()

    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.seller_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to modify this listing",
        )

    return listing


@router.post("/", response_model=ListingDetail, status_code=status.HTTP_201_CREATED)
async def create_listing(
    payload: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    category = await db.get(Category, payload.category_id)
    if category is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category does not exist")

    listing = Listing(
        seller_id=current_user.id,
        title=payload.title,
        description=payload.description,
        price=payload.price,
        condition=payload.condition,
        category_id=payload.category_id,
        city=payload.city,
        neighborhood=payload.neighborhood,
    )
    db.add(listing)
    await db.flush()  # assigns listing.id without committing yet, so we can attach images in the same transaction

    for i, url in enumerate(payload.image_urls):
        db.add(ListingImage(listing_id=listing.id, url=url, order=i))

    await db.commit()

    return await _get_listing_detail(listing.id, db)


@router.get("/", response_model=PaginatedListings)
async def search_listings(
    q: Optional[str] = Query(default=None, description="Keyword search in title/description"),
    category_id: Optional[uuid.UUID] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    condition: Optional[Condition] = None,
    city: Optional[str] = None,
    sort: Literal["newest", "price_asc", "price_desc"] = "newest",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    # Only ever show active listings on the public search/browse endpoint —
    # sold and flagged listings shouldn't clutter buyer search results.
    conditions = [Listing.status == ListingStatus.active]

    if q:
        like_pattern = f"%{q}%"
        conditions.append(
            (Listing.title.ilike(like_pattern)) | (Listing.description.ilike(like_pattern))
        )
    if category_id:
        conditions.append(Listing.category_id == category_id)
    if min_price is not None:
        conditions.append(Listing.price >= min_price)
    if max_price is not None:
        conditions.append(Listing.price <= max_price)
    if condition:
        conditions.append(Listing.condition == condition)
    if city:
        conditions.append(Listing.city.ilike(city))

    count_stmt = select(func.count()).select_from(Listing).where(*conditions)
    total = (await db.execute(count_stmt)).scalar_one()

    sort_map = {
        "newest": Listing.created_at.desc(),
        "price_asc": Listing.price.asc(),
        "price_desc": Listing.price.desc(),
    }

    stmt = (
        select(Listing)
        .where(*conditions)
        .options(selectinload(Listing.images))
        .order_by(sort_map[sort])
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    listings = (await db.execute(stmt)).scalars().all()

    items = [
        ListingListItem(
            id=l.id,
            title=l.title,
            price=l.price,
            condition=l.condition,
            city=l.city,
            status=l.status,
            created_at=l.created_at,
            cover_image_url=(
                sorted(l.images, key=lambda img: img.order)[0].url if l.images else None
            ),
        )
        for l in listings
    ]

    return PaginatedListings(items=items, total=total, page=page, page_size=page_size)


async def _get_listing_detail(listing_id: uuid.UUID, db: AsyncSession) -> ListingDetail:
    stmt = (
        select(Listing)
        .where(Listing.id == listing_id)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.category),
            selectinload(Listing.seller),
        )
    )
    listing = (await db.execute(stmt)).scalar_one_or_none()
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    listing.images.sort(key=lambda img: img.order)
    return ListingDetail.model_validate(listing)


@router.get("/{listing_id}", response_model=ListingDetail)
async def get_listing(listing_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    # Naive view-count increment — no dedup yet (that's the stretch item
    # noted in the docs: IP-hash-based dedup to stop refresh-spam inflating
    # counts). Fine for MVP; flagged here so it's not mistaken for the real thing.
    listing = await db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")
    listing.view_count += 1
    await db.commit()

    return await _get_listing_detail(listing_id, db)


@router.patch("/{listing_id}", response_model=ListingDetail)
async def update_listing(
    listing_id: uuid.UUID,
    payload: ListingUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    listing = await _get_owned_listing(listing_id, current_user, db)

    updates = payload.model_dump(exclude_unset=True)  # only fields the client actually sent

    if "category_id" in updates:
        category = await db.get(Category, updates["category_id"])
        if category is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category does not exist")

    for field, value in updates.items():
        setattr(listing, field, value)

    await db.commit()
    return await _get_listing_detail(listing_id, db)


@router.delete("/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_listing(
    listing_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    listing = await _get_owned_listing(listing_id, current_user, db)
    await db.delete(listing)
    await db.commit()