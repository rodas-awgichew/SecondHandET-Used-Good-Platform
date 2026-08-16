from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.user import IDVerificationStatus, User
from app.schemas.user import SubmitIDVerification, UserPublic

router = APIRouter()


@router.post("/me/verify-id", response_model=UserPublic)
async def submit_id_verification(
    payload: SubmitIDVerification,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # This only moves status to 'pending' — it never sets is_verified.
    # That flip requires an admin role.
    current_user.national_id_number = payload.national_id_number
    current_user.national_id_photo_url = payload.national_id_photo_url
    current_user.id_verification_status = IDVerificationStatus.pending

    await db.commit()
    await db.refresh(current_user)
    return current_user