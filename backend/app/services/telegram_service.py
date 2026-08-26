import html
import logging
import asyncio
from decimal import Decimal

import httpx

from app.core.config import settings
from app.models.listing import Listing

logger = logging.getLogger(__name__)


def _format_price(price: Decimal | float) -> str:
    return f"{price:,.2f} ETB"


async def publish_listing(listing: Listing) -> None:
    """Publish a paid listing to the configured Telegram channel.

    Telegram is optional. Errors are logged rather than raised so a Telegram
    outage cannot turn a successful payment into a failed API request.
    """
    if not settings.TELEGRAM_BOT_TOKEN or not settings.TELEGRAM_CHANNEL_ID:
        logger.warning("Telegram publishing skipped: bot token or channel ID is not configured")
        return

    title = html.escape(listing.title)
    description = html.escape(listing.description[:2500])
    city = html.escape(listing.city)
    condition = html.escape(listing.condition.value)
    listing_base_url = settings.TELEGRAM_LISTING_BASE_URL or settings.FRONTEND_ORIGIN
    listing_url = f"{listing_base_url.rstrip('/')}/listings/{listing.id}"
    seller = listing.seller
    seller_rating = f"{seller.avg_rating:.1f}/5" if seller.avg_rating is not None else "No ratings yet"
    seller_verified = "Yes" if seller.is_verified else "No"
    message = (
        f"<b>{title}</b>\n\n"
        f"{description}\n\n"
        f"<b>Price:</b> {_format_price(listing.price)}\n"
        f"<b>Condition:</b> {condition}\n"
        f"<b>Location:</b> {city}\n\n"
        f"<b>Seller:</b> {html.escape(seller.name)}\n"
        f"<b>Seller rating:</b> {seller_rating}\n"
        f"<b>Verified seller:</b> {seller_verified}\n\n"
        f'<a href="{html.escape(listing_url, quote=True)}">View listing</a>'
    )
    endpoint = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage"

    payload = {
        "chat_id": settings.TELEGRAM_CHANNEL_ID.strip(),
        "text": message,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }

    for attempt in range(1, 4):
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(endpoint, json=payload)
                response.raise_for_status()
                telegram_result = response.json()
                if not telegram_result.get("ok"):
                    logger.error(
                        "Telegram rejected listing %s: %s",
                        listing.id,
                        telegram_result.get("description", response.text),
                    )
                return
        except httpx.HTTPStatusError as exc:
            logger.error(
                "Telegram rejected listing %s with HTTP %s: %s",
                listing.id,
                exc.response.status_code,
                exc.response.text[:500],
            )
            return
        except httpx.RequestError as exc:
            if attempt == 3:
                logger.error(
                    "Could not reach Telegram after %s attempts for listing %s: %s",
                    attempt,
                    listing.id,
                    exc,
                )
                return
            await asyncio.sleep(attempt)