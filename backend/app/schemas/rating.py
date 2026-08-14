import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class RatingCreate(BaseModel):
    seller_id: uuid.UUID
    listing_id: Optional[uuid.UUID] = None
    score: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)


class RatingPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    seller_id: uuid.UUID
    rater_id: uuid.UUID
    listing_id: Optional[uuid.UUID]
    score: int
    comment: Optional[str]
    created_at: datetime