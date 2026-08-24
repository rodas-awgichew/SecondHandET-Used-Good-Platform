import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.listing import Listing
from app.models.rating import Rating
from app.models.user import User
from app.schemas.rating import RatingCreate, RatingPublic

router = APIRouter()


@router.post("/", response_model=RatingPublic, status_code=status.HTTP_201_CREATED)
async def create_rating(
    payload: RatingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.seller_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You can't rate yourself")

    seller = await db.get(User, payload.seller_id)
    if seller is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found")

    if payload.listing_id is not None:
        listing = await db.get(Listing, payload.listing_id)
        if listing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")
        if listing.seller_id != payload.seller_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This listing belongs to a different seller")

    # The DB unique constraint is (rater_id, seller_id, listing_id) — but
    # Postgres treats every NULL as distinct from every other NULL, so that
    # constraint silently does nothing when listing_id is omitted. Without
    # this explicit check, a rater could submit unlimited ratings for the
    # same seller as long as they never attach a listing_id.
    existing_query = select(Rating).where(
        Rating.rater_id == current_user.id,
        Rating.seller_id == payload.seller_id,
        Rating.listing_id == payload.listing_id,
    )
    if (await db.execute(existing_query)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You've already rated this seller for this listing",
        )

    rating = Rating(
        seller_id=payload.seller_id,
        rater_id=current_user.id,
        listing_id=payload.listing_id,
        score=payload.score,
        comment=payload.comment,
    )
    db.add(rating)
    await db.flush()

    # Recompute and cache the average rather than computing it on every
    # profile view — ratings are written rarely, profiles are read often,
    # so we pay the aggregation cost once here instead of on every read.
    avg_result = await db.execute(
        select(func.avg(Rating.score)).where(Rating.seller_id == payload.seller_id)
    )
    seller.avg_rating = round(float(avg_result.scalar_one()), 2)

    await db.commit()
    await db.refresh(rating)
    return rating


@router.get("/seller/{seller_id}", response_model=list[RatingPublic])
async def list_ratings_for_seller(seller_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Rating).where(Rating.seller_id == seller_id).order_by(Rating.created_at.desc())
    )
    return result.scalars().all()
