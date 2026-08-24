import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.deps import get_current_user
from app.api.v1.listings import _is_currently_featured
from app.core.database import get_db
from app.models.favorite import Favorite
from app.models.listing import Listing
from app.models.user import User
from app.schemas.listing import ListingListItem

router = APIRouter()


@router.get("/", response_model=list[ListingListItem])
async def list_favorites(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns the favorited LISTINGS (title/price/image/etc.), not the bare
    Favorite join rows — the frontend renders this straight into listing
    cards and has no way to look up listing details from a join row alone.
    Ordered by when it was favorited, not listing creation time.
    """
    stmt = (
        select(Listing)
        .join(Favorite, Favorite.listing_id == Listing.id)
        .where(Favorite.user_id == current_user.id)
        .options(selectinload(Listing.images))
        .order_by(Favorite.created_at.desc())
    )
    listings = (await db.execute(stmt)).scalars().all()

    return [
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
            is_featured=_is_currently_featured(l),
        )
        for l in listings
    ]


@router.post("/{listing_id}", status_code=status.HTTP_201_CREATED)
async def create_favorite(
    listing_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    listing = await db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    existing = await db.execute(
        select(Favorite).where(
            Favorite.user_id == current_user.id,
            Favorite.listing_id == listing_id,
        )
    )
    if existing.scalar_one_or_none() is not None:
        return {"favorited": True}  # already favorited — idempotent, not an error

    favorite = Favorite(user_id=current_user.id, listing_id=listing_id)
    db.add(favorite)
    await db.commit()
    return {"favorited": True}


@router.delete("/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_favorite(
    listing_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Favorite).where(
            Favorite.user_id == current_user.id,
            Favorite.listing_id == listing_id,
        )
    )
    favorite = result.scalar_one_or_none()
    if favorite is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Favorite not found")

    await db.delete(favorite)
    await db.commit()