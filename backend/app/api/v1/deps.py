import uuid
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import JWTError, decode_token
from app.models.user import User

bearer_scheme = HTTPBearer()

optional_bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(credentials.credentials)
    except JWTError:
        raise credentials_exception

    # Reject a refresh token if someone tries to use it as an access token —
    # this is exactly the check the "type" claim in security.py exists for.
    if payload.get("type") != "access":
        raise credentials_exception

    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
    user = result.scalar_one_or_none()
    if user is None:
        raise credentials_exception

    # A token issued BEFORE the user's last password change is stale 
    if user.password_changed_at is not None:
        token_issued_at = payload.get("iat")
        if token_issued_at is None or token_issued_at < user.password_changed_at.timestamp():
            raise credentials_exception

    # Checked here, not just at login: this is what makes a ban take effect immediately instead of waiting up to 30 minutes
    if user.is_banned:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been suspended",
        )

    return user


async def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    """Layers on top of get_current_user rather than duplicating the token
    logic — anything that's true for 'a valid, non-banned user' is also a
    prerequisite for 'a valid admin'."""
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This action requires admin privileges",
        )
    return current_user

async def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    if credentials is None:
        return None

    try:
        payload = decode_token(credentials.credentials)

        if payload.get("type") != "access" or not payload.get("sub"):
            return None

        result = await db.execute(
            select(User).where(User.id == uuid.UUID(payload["sub"]))
        )
        user = result.scalar_one_or_none()

        if user is None or user.is_banned:
            return None

        return user
    except (JWTError, ValueError):
        return None
