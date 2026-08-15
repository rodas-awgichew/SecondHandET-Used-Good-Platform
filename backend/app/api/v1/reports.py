from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.listing import Listing, ListingStatus
from app.models.report import Report, ReportStatus
from app.models.user import User
from app.schemas.report import ReportCreate, ReportPublic

router = APIRouter()

# How many *open* reports a listing needs before it's auto-hidden pending
# review. A real number would come from tuning against actual abuse
# patterns — 3 is a reasonable, easily-explained starting point for a demo.
AUTO_HIDE_THRESHOLD = 3


@router.post("/", response_model=ReportPublic, status_code=status.HTTP_201_CREATED)
async def create_report(
    payload: ReportCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    listing = await db.get(Listing, payload.listing_id)
    if listing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.seller_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You can't report your own listing")

    # Without this, one person filing the same report 3 times would hit
    # AUTO_HIDE_THRESHOLD by themselves — the threshold only means anything
    # if it counts distinct reporters, so we block a second open report
    # from the same person on the same listing.
    existing = await db.execute(
        select(Report).where(
            Report.listing_id == payload.listing_id,
            Report.reporter_id == current_user.id,
            Report.status == ReportStatus.open,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You've already reported this listing — it's pending review",
        )

    report = Report(
        listing_id=payload.listing_id,
        reporter_id=current_user.id,
        reason=payload.reason,
    )
    db.add(report)
    await db.flush()

    open_report_count = await db.execute(
        select(func.count())
        .select_from(Report)
        .where(Report.listing_id == payload.listing_id, Report.status == ReportStatus.open)
    )
    count = open_report_count.scalar_one()

    # Don't flag a listing that's already sold — hiding a completed
    # transaction from browse results serves no purpose, and it would
    # violate the status caveat from the schema docs (flagged and sold
    # can't be represented at the same time with a single status column).
    if count >= AUTO_HIDE_THRESHOLD and listing.status != ListingStatus.sold:
        listing.status = ListingStatus.flagged

    await db.commit()
    await db.refresh(report)
    return report


# NOTE: no GET /reports (admin queue) endpoint yet — that requires an admin
# role, which doesn't exist in the schema yet (only the is_verified boolean
# on users). Building a moderation list endpoint without access control
# would let any authenticated user read every report's reason and reporter
# identity. This is explicitly a stretch item once an admin flag/role exists.