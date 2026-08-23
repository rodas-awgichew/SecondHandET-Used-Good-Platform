from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.user import IDVerificationStatus, User
from app.core.security import hash_password, verify_password
from app.schemas.user import ChangePasswordRequest, SubmitIDVerification, UserPublic, UserUpdate

router = APIRouter()


@router.patch("/me", response_model=UserPublic)
async def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates and updates["email"] != current_user.email:
        existing = await db.execute(select(User).where(User.email == updates["email"]))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That email is already in use")
    for field, value in updates.items():
        setattr(current_user, field, value)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That email is already in use")
    await db.refresh(current_user)
    return current_user


@router.patch("/me/password")
async def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    current_user.password_hash = hash_password(payload.new_password)
    current_user.password_changed_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Password updated. Please log in again on your other devices."}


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
