import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.deps import get_current_admin
from app.core.database import get_db
from app.models.listing import Listing, ListingStatus
from app.models.payment import Payment, PaymentStatus
from app.models.report import Report, ReportStatus
from app.models.user import IDVerificationStatus, User
from app.schemas.admin import (
    AdminListingItem,
    AdminListingStatusUpdate,
    AdminReportItem,
    AdminReportStatusUpdate,
    AdminUserItem,
    BanUserRequest,
    IDVerificationDecision,
    PaginatedAdminListings,
    PaginatedAdminReports,
    PaginatedAdminUsers,
    AdminPaymentItem,
    PaginatedAdminPayments,
)
from app.core.security import create_access_token, create_refresh_token, verify_password
from app.schemas.auth import LoginResponse
from app.schemas.user import UserLogin

router = APIRouter()


@router.post("/auth/login", response_model=LoginResponse)
async def admin_login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    """Dedicated admin login endpoint. Only pre-provisioned is_admin users pass."""
    user = (await db.execute(
        select(User).where(or_(User.phone == payload.identifier, User.email == payload.identifier))
    )).scalar_one_or_none()
    if user is None or not user.is_admin or user.is_banned or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid administrator credentials")
    return LoginResponse(access_token=create_access_token(user.id), refresh_token=create_refresh_token(user.id), user=user)


@router.get("/payments", response_model=PaginatedAdminPayments)
async def admin_list_payments(
    payment_status: Optional[PaymentStatus] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    conditions = [Payment.status == payment_status] if payment_status else []
    total = (await db.execute(select(func.count()).select_from(Payment).where(*conditions))).scalar_one()
    rows = (await db.execute(
        select(Payment, Listing.title, User.name)
        .outerjoin(Listing, Payment.listing_id == Listing.id)
        .outerjoin(User, Payment.user_id == User.id)
        .where(*conditions)
        .order_by(Payment.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )).all()
    return PaginatedAdminPayments(
        items=[AdminPaymentItem(id=p.id, tx_ref=p.tx_ref, listing_id=p.listing_id, listing_title=title, seller_name=name, tier=p.tier, amount=p.amount, currency=p.currency, status=p.status, created_at=p.created_at, paid_at=p.paid_at) for p, title, name in rows],
        total=total, page=page, page_size=page_size,
    )


# ---------------------------------------------------------------------------
# Listings — full visibility across every seller and every status, which is
# exactly what the public /listings endpoint deliberately does NOT provide.
# ---------------------------------------------------------------------------


@router.get("/listings", response_model=PaginatedAdminListings)
async def admin_list_listings(
    status_filter: Optional[ListingStatus] = Query(default=None, alias="status"),
    seller_id: Optional[uuid.UUID] = None,
    category_id: Optional[uuid.UUID] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    conditions = []
    if status_filter:
        conditions.append(Listing.status == status_filter)
    if seller_id:
        conditions.append(Listing.seller_id == seller_id)
    if category_id:
        conditions.append(Listing.category_id == category_id)

    count_stmt = select(func.count()).select_from(Listing).where(*conditions)
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = (
        select(Listing)
        .where(*conditions)
        .options(selectinload(Listing.seller))
        .order_by(Listing.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    listings = (await db.execute(stmt)).scalars().all()

    # One grouped query for open-report counts across the whole page,
    # rather than one query per listing (N+1) — matters once this list is
    # actually long.
    listing_ids = [l.id for l in listings]
    report_counts: dict[uuid.UUID, int] = {}
    if listing_ids:
        report_stmt = (
            select(Report.listing_id, func.count())
            .where(Report.listing_id.in_(listing_ids), Report.status == ReportStatus.open)
            .group_by(Report.listing_id)
        )
        report_counts = dict((await db.execute(report_stmt)).all())

    items = [
        AdminListingItem(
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
            seller_id=l.seller_id,
            seller_name=l.seller.name,
            seller_phone=l.seller.phone,
            open_report_count=report_counts.get(l.id, 0),
        )
        for l in listings
    ]

    return PaginatedAdminListings(items=items, total=total, page=page, page_size=page_size)


@router.patch("/listings/{listing_id}/status", response_model=AdminListingItem)
async def admin_update_listing_status(
    listing_id: uuid.UUID,
    payload: AdminListingStatusUpdate,
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """The un-flag path: after reviewing a flagged listing, an admin sets
    it back to active (or confirms it should stay hidden). No ownership
    check here on purpose — admin authority overrides seller ownership."""
    stmt = select(Listing).where(Listing.id == listing_id).options(selectinload(Listing.seller))
    listing = (await db.execute(stmt)).scalar_one_or_none()
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    listing.status = payload.status
    await db.commit()
    await db.refresh(listing)

    report_stmt = (
        select(func.count())
        .select_from(Report)
        .where(Report.listing_id == listing_id, Report.status == ReportStatus.open)
    )
    open_count = (await db.execute(report_stmt)).scalar_one()

    return AdminListingItem(
        id=listing.id,
        title=listing.title,
        price=listing.price,
        condition=listing.condition,
        city=listing.city,
        status=listing.status,
        tier=listing.tier,
        payment_status=listing.payment_status,
        view_count=listing.view_count,
        created_at=listing.created_at,
        seller_id=listing.seller_id,
        seller_name=listing.seller.name,
        seller_phone=listing.seller.phone,
        open_report_count=open_count,
    )


@router.delete("/listings/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_listing(
    listing_id: uuid.UUID,
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """For clearly prohibited content that shouldn't just be hidden but
    removed outright. Reports referencing this listing survive via
    ON DELETE SET NULL — deleting the listing doesn't erase why it was
    reported in the first place."""
    listing = await db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")
    await db.delete(listing)
    await db.commit()


@router.get("/reports", response_model=PaginatedAdminReports)
async def admin_list_reports(
    status_filter: ReportStatus = Query(default=ReportStatus.open, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    conditions = [Report.status == status_filter]

    count_stmt = select(func.count()).select_from(Report).where(*conditions)
    total = (await db.execute(count_stmt)).scalar_one()

    # outerjoin on Listing — a report's listing_id can be NULL if the listing was since deleted (ON DELETE SET NULL), and the report should still show up in the queue with that context, not vanish.
    stmt = (
        select(Report, Listing.title, User.name)
        .outerjoin(Listing, Report.listing_id == Listing.id)
        .join(User, Report.reporter_id == User.id)
        .where(*conditions)
        .order_by(Report.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await db.execute(stmt)).all()

    items = [
        AdminReportItem(
            id=report.id,
            listing_id=report.listing_id,
            listing_title=listing_title,
            reporter_id=report.reporter_id,
            reporter_name=reporter_name,
            reason=report.reason,
            status=report.status,
            created_at=report.created_at,
        )
        for report, listing_title, reporter_name in rows
    ]

    return PaginatedAdminReports(items=items, total=total, page=page, page_size=page_size)


@router.patch("/reports/{report_id}", response_model=AdminReportItem)
async def admin_update_report_status(
    report_id: uuid.UUID,
    payload: AdminReportStatusUpdate,
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Deliberately does NOT also touch the listing's status — resolving a
    report and changing listing visibility are two separate admin
    decisions. An admin might mark a report 'reviewed' and still choose to
    keep a listing flagged, or vice versa; automatically coupling them
    would hide that choice inside a side effect."""
    report = await db.get(Report, report_id)
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    report.status = payload.status
    await db.commit()
    await db.refresh(report)

    listing_title = None
    if report.listing_id:
        listing = await db.get(Listing, report.listing_id)
        listing_title = listing.title if listing else None

    reporter = await db.get(User, report.reporter_id)

    return AdminReportItem(
        id=report.id,
        listing_id=report.listing_id,
        listing_title=listing_title,
        reporter_id=report.reporter_id,
        reporter_name=reporter.name,
        reason=report.reason,
        status=report.status,
        created_at=report.created_at,
    )


# ---------------------------------------------------------------------------
# Users — ID verification review queue, ban/unban.
# ---------------------------------------------------------------------------


@router.get("/users", response_model=PaginatedAdminUsers)
async def admin_list_users(
    q: Optional[str] = Query(default=None, description="Search by name or phone"),
    is_banned: Optional[bool] = None,
    id_verification_status: Optional[IDVerificationStatus] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    conditions = []
    if q:
        like_pattern = f"%{q}%"
        conditions.append(or_(User.name.ilike(like_pattern), User.phone.ilike(like_pattern)))
    if is_banned is not None:
        conditions.append(User.is_banned == is_banned)
    if id_verification_status:
        conditions.append(User.id_verification_status == id_verification_status)

    count_stmt = select(func.count()).select_from(User).where(*conditions)
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = (
        select(User)
        .where(*conditions)
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    users = (await db.execute(stmt)).scalars().all()

    return PaginatedAdminUsers(items=users, total=total, page=page, page_size=page_size)


@router.patch("/users/{user_id}/id-verification", response_model=AdminUserItem)
async def admin_review_id_verification(
    user_id: uuid.UUID,
    payload: IDVerificationDecision,
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user.id_verification_status != IDVerificationStatus.pending:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This user has no pending ID verification to review",
        )

    if payload.decision == "approve":
        user.id_verification_status = IDVerificationStatus.verified
        user.is_verified = True
    else:
        user.id_verification_status = IDVerificationStatus.rejected
        # is_verified deliberately left untouched (stays False) 

    await db.commit()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}/ban", response_model=AdminUserItem)
async def admin_ban_user(
    user_id: uuid.UUID,
    payload: BanUserRequest,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You can't ban your own account")

    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can't ban another admin account through this endpoint",
        )

    user.is_banned = True
    user.banned_reason = payload.reason
    user.banned_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}/unban", response_model=AdminUserItem)
async def admin_unban_user(
    user_id: uuid.UUID,
    _admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_banned = False
    user.banned_reason = None
    user.banned_at = None

    await db.commit()
    await db.refresh(user)
    return user
