import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.listing import Listing, ListingPaymentStatus, ListingTier
from app.models.payment import Payment, PaymentStatus
from app.schemas.payment import VerifyPaymentRequest, VerifyPaymentResponse
from app.services.chapa_service import ChapaError, verify_transaction, verify_webhook_signature

router = APIRouter()
logger = logging.getLogger(__name__)


async def _apply_payment_result(tx_ref: str, chapa_status: str, db: AsyncSession) -> Payment:
    """
    The single place that turns a Chapa status string into database state
    changes — used by both the webhook and the manual /verify endpoint, so
    the two paths can never apply the result differently. Idempotent: if
    this payment was already marked success, calling it again (e.g. both
    the webhook AND the return-page verify fire for the same payment) is a
    safe no-op rather than double-processing.
    """
    result = await db.execute(select(Payment).where(Payment.tx_ref == tx_ref))
    payment = result.scalar_one_or_none()

    if payment is None:
        logger.warning(f"Received payment result for unknown tx_ref={tx_ref}")
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown transaction")

    if payment.status == PaymentStatus.success:
        return payment  # already processed — idempotent no-op

    now = datetime.now(timezone.utc)

    if chapa_status == "success":
        payment.status = PaymentStatus.success
        payment.paid_at = now

        if payment.listing_id:
            listing = await db.get(Listing, payment.listing_id)
            if listing:
                listing.payment_status = ListingPaymentStatus.paid
                if payment.tier == ListingTier.featured:
                    listing.featured_until = now + timedelta(days=settings.FEATURED_DURATION_DAYS)
    elif chapa_status in ("pending", "processing"):
        # Genuinely still in progress on Chapa's side 
        pass
    else:
        payment.status = PaymentStatus.failed
        if payment.listing_id:
            listing = await db.get(Listing, payment.listing_id)
            if listing:
                listing.payment_status = ListingPaymentStatus.failed

    await db.commit()
    await db.refresh(payment)
    return payment


@router.post("/verify", response_model=VerifyPaymentResponse)
async def verify_payment(payload: VerifyPaymentRequest, db: AsyncSession = Depends(get_db)):
    """
    Called by the frontend's payment-success page after Chapa redirects
    the browser back. Takes ONLY tx_ref — see VerifyPaymentRequest for why
    a client-supplied status is never accepted here. This calls Chapa's
    own verify endpoint to get the authoritative answer, so it works even
    if the webhook hasn't arrived yet (or never arrives, in local dev
    without a public callback URL — see BACKEND_PUBLIC_URL).
    """
    # When the webhook already marked this payment successful, return our
    # local result immediately. A redundant external verification can hang
    # after the listing is already live.
    existing = (await db.execute(select(Payment).where(Payment.tx_ref == payload.tx_ref))).scalar_one_or_none()
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown transaction")
    if existing.status == PaymentStatus.success:
        return VerifyPaymentResponse(status=existing.status, listing_id=existing.listing_id, tx_ref=existing.tx_ref)

    try:
        chapa_response = await verify_transaction(payload.tx_ref)
    except ChapaError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))

    chapa_status = chapa_response.get("data", {}).get("status", "failed")
    payment = await _apply_payment_result(payload.tx_ref, chapa_status, db)

    return VerifyPaymentResponse(
        status=payment.status, listing_id=payment.listing_id, tx_ref=payment.tx_ref
    )


@router.post("/chapa/webhook", status_code=status.HTTP_200_OK)
async def chapa_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    """
    Public endpoint — Chapa calls this directly, no user is logged in.
    Authenticity comes entirely from the signature check below, not from
    auth headers. Must read the RAW body for signature verification
    before any JSON parsing touches it (re-serializing can reorder
    keys/whitespace and produce a different hash than what Chapa signed).
    """
    raw_body = await request.body()
    signature = request.headers.get("Chapa-Signature") or request.headers.get("x-chapa-signature")

    if not verify_webhook_signature(raw_body, signature):
        logger.warning("Rejected webhook with invalid or missing Chapa signature")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid signature")

    payload = await request.json()
    tx_ref = payload.get("tx_ref")
    chapa_status = payload.get("status")

    if not tx_ref:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing tx_ref")

    await _apply_payment_result(tx_ref, chapa_status, db)

    return {"received": True}


@router.get("/chapa/webhook")
async def chapa_callback_redirect(
    tx_ref: str | None = Query(default=None),
    trx_ref: str | None = Query(default=None),
):
    """Bridge Chapa browser callbacks to the frontend confirmation page.

    Some Chapa flows use ``callback_url`` as a browser redirect and send a
    GET request, while the signed POST webhook is still the authoritative
    server-to-server notification. This route never changes payment state.
    """
    reference = tx_ref or trx_ref
    target = settings.CHAPA_RETURN_URL or f"{settings.FRONTEND_ORIGIN}/payment/success"
    if reference:
        separator = "&" if "?" in target else "?"
        target = f"{target}{separator}tx_ref={reference}"
    return RedirectResponse(url=target, status_code=status.HTTP_303_SEE_OTHER)