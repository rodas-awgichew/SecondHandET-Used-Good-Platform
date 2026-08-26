import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.deps import get_current_user, get_optional_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.category import Category
from app.models.listing import (
    Condition,
    Listing,
    ListingPaymentStatus,
    ListingStatus,
    ListingTier,
)
from app.models.listing_image import ListingImage
from app.models.payment import Payment, PaymentStatus
from app.models.user import IDVerificationStatus, User
from app.schemas.listing import (
    ListingCreate,
    ListingDetail,
    ListingImageInput,
    ListingImagePublic,
    ListingListItem,
    ListingUpdate,
    MyListingItem,
    PaginatedListings,
    PaginatedMyListings,
)
from app.schemas.payment import PaymentInitiateResponse
from app.services.chapa_service import ChapaError, initialize_transaction
from app.services.cloudinary_service import delete_asset

router = APIRouter()

TIER_FEES = {
    ListingTier.basic: Decimal(settings.LISTING_FEE_BASIC),
    ListingTier.featured: Decimal(settings.LISTING_FEE_FEATURED),
}


def _generate_tx_ref() -> str:
    return f"SHET-{uuid.uuid4().hex}"


def _is_currently_featured(listing: Listing) -> bool:
    return (
        listing.tier == ListingTier.featured
        and listing.featured_until is not None
        and listing.featured_until > datetime.now(timezone.utc)
    )


async def _get_owned_listing(listing_id: uuid.UUID, current_user: User, db: AsyncSession) -> Listing:
    """Shared by PATCH, DELETE, and retry-payment — fetches the listing and
    enforces ownership in one place so those routes can't drift out of sync."""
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


async def _initiate_listing_payment(
    listing: Listing, tier: ListingTier, current_user: User, db: AsyncSession
) -> PaymentInitiateResponse:
    """Shared by create_listing and retry_payment — creates a Payment row
    and calls Chapa. Kept as one function so both entry points can never
    diverge in amount lookup, tx_ref generation, or error handling."""
    tx_ref = _generate_tx_ref()
    amount = TIER_FEES[tier]

    payment = Payment(
        listing_id=listing.id,
        user_id=current_user.id,
        tx_ref=tx_ref,
        tier=tier,
        amount=amount,
        currency="ETB",
        status=PaymentStatus.pending,
    )
    db.add(payment)
    await db.commit()

    try:
        checkout_url = await initialize_transaction(
            tx_ref=tx_ref,
            amount=amount,
            email=current_user.email or "no-reply@secondhandet.example",
            first_name=current_user.name.split(" ")[0],
            last_name=(current_user.name.split(" ", 1)[1] if " " in current_user.name else "Seller"),
            phone_number=current_user.phone,
            title=f"SecondHand ET — {tier.value} listing fee",
            description=f"Listing fee for: {listing.title}"[:100],
        )
    except ChapaError as e:
        # The listing and Payment row both still exist (payment_status
        # stays 'pending') — the seller can retry via
        # POST /listings/{id}/retry-payment rather than losing everything
        # they already filled in because Chapa's API had a bad moment.
        payment.status = PaymentStatus.failed
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not start payment: {e}",
        )

    return PaymentInitiateResponse(
        listing_id=listing.id, tx_ref=tx_ref, checkout_url=checkout_url, amount=amount, tier=tier
    )


@router.post("/", response_model=PaymentInitiateResponse, status_code=status.HTTP_201_CREATED)
async def create_listing(
    payload: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Creates the listing row immediately (payment_status='pending', not yet
    visible in search) and returns a Chapa checkout_url in the same
    response — the frontend must redirect the browser there right away.
    The listing only becomes visible once payment is confirmed, via either
    the webhook or the return-page's call to /payments/verify.
    """
    if not current_user.is_verified:
        detail_by_status = {
            IDVerificationStatus.not_submitted: "Identity verification is required before you can create a listing. Submit your ID for review first.",
            IDVerificationStatus.pending: "Your identity verification is still under review. You can create a listing once it is approved.",
            IDVerificationStatus.rejected: "Your identity verification was not approved. Resubmit your ID before creating a listing.",
        }
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail_by_status.get(
                current_user.id_verification_status,
                "Identity verification is required before you can create a listing.",
            ),
        )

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
        address=payload.address,
        category_note=payload.category_note,
        tier=payload.tier,
        payment_status=ListingPaymentStatus.pending,
    )
    db.add(listing)
    await db.flush()  # assigns listing.id without committing yet, so images attach in the same transaction

    for i, image in enumerate(payload.images):
        db.add(
            ListingImage(
                listing_id=listing.id, url=image.url, public_id=image.public_id, order=i
            )
        )

    await db.commit()
    await db.refresh(listing)

    return await _initiate_listing_payment(listing, payload.tier, current_user, db)


@router.post("/{listing_id}/retry-payment", response_model=PaymentInitiateResponse)
async def retry_payment(
    listing_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """For when the initial Chapa call failed (network hiccup, Chapa
    outage) — re-initiates payment for an existing unpaid listing rather
    than forcing the seller to redo the entire listing form."""
    listing = await _get_owned_listing(listing_id, current_user, db)

    if listing.payment_status == ListingPaymentStatus.paid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This listing is already paid for")

    return await _initiate_listing_payment(listing, listing.tier, current_user, db)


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
    # Only active AND paid listings are publicly visible — an unpaid draft
    # (payment still pending/failed) never shows up here, regardless of
    # status, since it was never actually purchased.
    conditions = [
        Listing.status == ListingStatus.active,
        Listing.payment_status == ListingPaymentStatus.paid,
    ]

    # A banned seller's listings disappear from search immediately, without
    # needing to touch each listing individually — the ban itself is what
    # takes effect, not a side effect an admin has to remember to also
    # apply per-listing.
    conditions.append(
        Listing.seller_id.not_in(select(User.id).where(User.is_banned == True))  # noqa: E712
    )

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

    # The featured advantage: currently-featured listings sort first,
    # regardless of which sort the caller picked — then the chosen sort
    # applies within each group (featured-first, then newest/price/etc).
    now = datetime.now(timezone.utc)
    is_currently_featured_expr = and_(
        Listing.tier == ListingTier.featured,
        Listing.featured_until.isnot(None),
        Listing.featured_until > now,
    )

    stmt = (
        select(Listing)
        .where(*conditions)
        .options(selectinload(Listing.images))
        .order_by(is_currently_featured_expr.desc(), sort_map[sort])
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
            is_featured=_is_currently_featured(l),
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
    detail = ListingDetail.model_validate(listing)
    detail.is_featured = _is_currently_featured(listing)
    return detail


@router.get("/mine", response_model=PaginatedMyListings)
async def my_listings(
    status_filter: Optional[ListingStatus] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """The seller's own dashboard — every listing they own, in any status
    AND any payment_status (including unpaid drafts awaiting/failed on
    payment), not just what's currently active/paid and visible to buyers."""
    conditions = [Listing.seller_id == current_user.id]
    if status_filter:
        conditions.append(Listing.status == status_filter)

    count_stmt = select(func.count()).select_from(Listing).where(*conditions)
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = (
        select(Listing)
        .where(*conditions)
        .options(selectinload(Listing.images))
        .order_by(Listing.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    listings = (await db.execute(stmt)).scalars().all()

    items = [
        MyListingItem(
            id=l.id,
            title=l.title,
            price=l.price,
            condition=l.condition,
            city=l.city,
            status=l.status,
            tier=l.tier,
            payment_status=l.payment_status,
            view_count=l.view_count,
            created_at=l.created_at,
            cover_image_url=(
                sorted(l.images, key=lambda img: img.order)[0].url if l.images else None
            ),
            is_featured=_is_currently_featured(l),
        )
        for l in listings
    ]

    return PaginatedMyListings(items=items, total=total, page=page, page_size=page_size)


@router.get("/{listing_id}", response_model=ListingDetail)
async def get_listing(
    listing_id: uuid.UUID,
    current_user: User | None = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    listing = await db.get(Listing, listing_id)
    if (
        listing is None
        or listing.payment_status != ListingPaymentStatus.paid
        or listing.status != ListingStatus.active
    ):
        # Unpaid listings are invisible even to a direct ID lookup — the
        # owner manages them via /listings/me and /retry-payment instead,
        # not this public detail endpoint.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    # A seller reviewing their own item must not inflate its public view
    # count. Anonymous and other signed-in visitors still count as views.
    if current_user is None or current_user.id != listing.seller_id:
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

    # Sellers can mark their own active item sold, but only an admin can
    # flag or restore a moderation-hidden listing.
    if "status" in updates:
        if updates["status"] == ListingStatus.flagged or listing.status == ListingStatus.flagged:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only an admin can change a flagged listing")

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


@router.post("/{listing_id}/images", response_model=list[ListingImagePublic], status_code=status.HTTP_201_CREATED)
async def add_listing_images(
    listing_id: uuid.UUID,
    payload: list[ListingImageInput],
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Appends images to an existing listing — separate from creation so
    editing a listing's gallery doesn't require re-sending the whole
    listing body. Images are still uploaded to Cloudinary client-side
    first; this just persists the resulting URLs/public_ids."""
    listing = await _get_owned_listing(listing_id, current_user, db)

    existing_count_stmt = select(func.count()).select_from(ListingImage).where(
        ListingImage.listing_id == listing_id
    )
    existing_count = (await db.execute(existing_count_stmt)).scalar_one()

    if existing_count + len(payload) > 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A listing can have at most 10 images",
        )

    new_images = [
        ListingImage(
            listing_id=listing.id,
            url=img.url,
            public_id=img.public_id,
            order=existing_count + i,
        )
        for i, img in enumerate(payload)
    ]
    db.add_all(new_images)
    await db.commit()
    for img in new_images:
        await db.refresh(img)
    return new_images


@router.delete("/{listing_id}/images/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_listing_image(
    listing_id: uuid.UUID,
    image_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_owned_listing(listing_id, current_user, db)  # enforces ownership before touching the image

    image = await db.get(ListingImage, image_id)
    if image is None or image.listing_id != listing_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found on this listing")

    # Delete from Cloudinary first — if this fails, we keep the DB row so
    # we don't end up with an orphaned file and no record of it existing.
    # (Requires real Cloudinary credentials to actually succeed; see README.)
    delete_asset(image.public_id)

    await db.delete(image)
    await db.commit()
