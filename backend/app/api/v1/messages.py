import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.listing import Listing, ListingPaymentStatus, ListingStatus
from app.models.message import Message
from app.models.user import User
from app.schemas.message import InboxConversation, MessageCreate, MessagePublic

router = APIRouter()


@router.get("/inbox", response_model=list[InboxConversation])
async def inbox(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """One row per listing/person conversation, newest first."""
    sender = aliased(User)
    recipient = aliased(User)
    rows = (await db.execute(
        select(Message, Listing.title, sender.name, recipient.name)
        .join(Listing, Listing.id == Message.listing_id)
        .join(sender, sender.id == Message.sender_id)
        .join(recipient, recipient.id == Message.recipient_id)
        .where(or_(Message.sender_id == current_user.id, Message.recipient_id == current_user.id))
        .order_by(Message.created_at.desc())
    )).all()

    conversations: dict[tuple[uuid.UUID, uuid.UUID], InboxConversation] = {}
    for message, listing_title, sender_name, recipient_name in rows:
        other_id = message.recipient_id if message.sender_id == current_user.id else message.sender_id
        key = (message.listing_id, other_id)
        if key not in conversations:
            conversations[key] = InboxConversation(
                listing_id=message.listing_id,
                listing_title=listing_title,
                other_user_id=other_id,
                other_user_name=recipient_name if message.sender_id == current_user.id else sender_name,
                latest_message=message.body,
                latest_message_at=message.created_at,
                latest_is_sent_by_me=message.sender_id == current_user.id,
                unread_count=0,
            )
        if message.recipient_id == current_user.id and message.read_at is None:
            conversations[key].unread_count += 1
    return list(conversations.values())


@router.get("/", response_model=list[MessagePublic])
async def conversation(
    listing_id: uuid.UUID,
    other_user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Message).where(
        Message.listing_id == listing_id,
        or_(
            (Message.sender_id == current_user.id) & (Message.recipient_id == other_user_id),
            (Message.sender_id == other_user_id) & (Message.recipient_id == current_user.id),
        ),
    ).order_by(Message.created_at.asc())
    messages = (await db.execute(stmt)).scalars().all()
    now = datetime.now(timezone.utc)
    changed = False
    for message in messages:
        if message.recipient_id == current_user.id and message.read_at is None:
            message.read_at = now
            changed = True
    if changed:
        await db.commit()
    return messages


@router.post("/", response_model=MessagePublic, status_code=status.HTTP_201_CREATED)
async def send_message(
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.recipient_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot message yourself")
    listing = await db.get(Listing, payload.listing_id)
    if listing is None or listing.payment_status != ListingPaymentStatus.paid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")
    if listing.status != ListingStatus.active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This listing is not available for messages")
    # Buyers can open a conversation only with the seller. Sellers may reply
    # only to someone who has already contacted them about this listing.
    if current_user.id != listing.seller_id and payload.recipient_id != listing.seller_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Messages must be sent to the listing seller")
    if current_user.id == listing.seller_id:
        prior = await db.execute(select(Message.id).where(
            Message.listing_id == listing.id,
            Message.sender_id == payload.recipient_id,
            Message.recipient_id == current_user.id,
        ).limit(1))
        if prior.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The buyer must contact you first")
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Message cannot be empty")
    message = Message(listing_id=listing.id, sender_id=current_user.id, recipient_id=payload.recipient_id, body=body)
    db.add(message)
    await db.commit()
    await db.refresh(message)
    return message
