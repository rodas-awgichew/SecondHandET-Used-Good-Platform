import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.report import ReportStatus


class ReportCreate(BaseModel):
    listing_id: uuid.UUID
    reason: str = Field(min_length=5, max_length=255)


class ReportPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    listing_id: Optional[uuid.UUID]  # can become null after the listing is deleted — see model comment
    reporter_id: uuid.UUID
    reason: str
    status: ReportStatus
    created_at: datetime