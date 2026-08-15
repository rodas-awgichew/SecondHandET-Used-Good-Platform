import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict


class UserRegister(BaseModel):
    """What a client sends to create an account."""

    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=9, max_length=20)
    email: Optional[EmailStr] = None
    password: str = Field(min_length=8, max_length=128)
    city: Optional[str] = Field(default=None, max_length=120)


class UserLogin(BaseModel):
    phone: str
    password: str


class UserPublic(BaseModel):
    """What we send back"""

    model_config = ConfigDict(from_attributes=True)  

    id: uuid.UUID
    name: str
    phone: str
    email: Optional[str]
    city: Optional[str]
    is_verified: bool
    avg_rating: Optional[float]
    created_at: datetime
    oauth_provider: Optional[str] = None
    oauth_id: Optional[str] = None