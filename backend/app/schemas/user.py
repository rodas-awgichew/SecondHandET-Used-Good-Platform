import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict

from app.models.user import IDVerificationStatus


class UserRegister(BaseModel):
    """What a client sends to create an account. Note: no id, no is_verified,
    no avg_rating — those aren't the client's to set."""

    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=9, max_length=20)
    email: Optional[EmailStr] = None
    password: str = Field(min_length=8, max_length=128)
    city: Optional[str] = Field(default=None, max_length=120)


class UserLogin(BaseModel):
    """Accepts either phone or email as the identifier — phone stays the
    required, unique anchor identity (see UserRegister), but a user who
    also has an email on file shouldn't be forced to remember which one
    they registered with."""

    identifier: str
    password: str


class SubmitIDVerification(BaseModel):
    """Uploaded client-side to Cloudinary first (same pattern as listing
    images), then the resulting URL is submitted here alongside the ID
    number. This only ever sets status to 'pending' — a human reviews it
    before is_verified can become True. No endpoint in this codebase sets
    is_verified directly from user input."""

    national_id_number: str = Field(min_length=4, max_length=50)
    national_id_photo_url: str


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    city: Optional[str] = Field(default=None, max_length=120)
    avatar_url: Optional[str] = Field(default=None, max_length=500)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UserPublic(BaseModel):
    """What we send back. No password_hash field exists here at all —
    it's not filtered out, it's structurally absent."""

    model_config = ConfigDict(from_attributes=True)  # lets us build this straight from the ORM object

    id: uuid.UUID
    name: str
    phone: str
    email: Optional[str]
    city: Optional[str]
    is_verified: bool
    is_admin: bool = False
    id_verification_status: IDVerificationStatus
    avg_rating: Optional[float]
    avatar_url: Optional[str] = None
    created_at: datetime
    oauth_provider: Optional[str] = None
    oauth_id: Optional[str] = None
