import uuid

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import IDMixin


class ListingImage(Base, IDMixin):
    __tablename__ = "listing_images"

    listing_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("listings.id", ondelete="CASCADE")
    )
    url: Mapped[str] = mapped_column(String(500))
    # Cloudinary's own asset identifier — needed to call its delete API.
    # Without storing this, removing an image from a listing would only
    # ever delete our DB row, leaving the actual file orphaned on
    # Cloudinary forever (and counting against storage quota).
    public_id: Mapped[str] = mapped_column(String(300))
    order: Mapped[int] = mapped_column(Integer, default=0)

    listing: Mapped["Listing"] = relationship(back_populates="images")