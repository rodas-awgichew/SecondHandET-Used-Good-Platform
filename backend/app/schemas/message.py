import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MessageCreate(BaseModel):
    listing_id: uuid.UUID
    recipient_id: uuid.UUID
    body: str = Field(min_length=1, max_length=2000)


class MessagePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    listing_id: uuid.UUID
    sender_id: uuid.UUID
    recipient_id: uuid.UUID
    body: str
    created_at: datetime
    read_at: datetime | None = None


class InboxConversation(BaseModel):
    listing_id: uuid.UUID
    listing_title: str
    other_user_id: uuid.UUID
    other_user_name: str
    latest_message: str
    latest_message_at: datetime
    latest_is_sent_by_me: bool
    unread_count: int
