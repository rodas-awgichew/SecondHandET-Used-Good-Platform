import hashlib
import logging
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    JWTError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginResponse,
    RefreshRequest,
    ResetPasswordRequest,
    TokenPair,
)
from app.schemas.user import UserLogin, UserPublic, UserRegister
from app.services import oauth as oauth_service

router = APIRouter()
logger = logging.getLogger(__name__)


def _hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _send_reset_email(recipient: str, reset_url: str) -> None:
    body = (
        "We received a request to reset your password.\n\n"
        f"Reset it here: {reset_url}\n\n"
        f"This link expires in {settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes "
        "and can only be used once. If you did not make this request, you can ignore this email."
    )
    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
            json={
                "from": settings.RESEND_FROM,
                "to": [recipient],
                "subject": "Reset your Secondhand ET password",
                "text": body,
            },
            timeout=10.0,
        )
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        logger.error("Resend rejected password reset email: status=%s body=%s", exc.response.status_code, exc.response.text)
        raise
    except httpx.HTTPError:
        logger.exception("Resend request failed while sending a password reset email")
        raise

    logger.info("Password reset email accepted by Resend for recipient=%s", recipient)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password(
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    message = "If an account with that email exists, a password reset link has been sent."
    result = await db.execute(select(User).where(User.email == str(payload.email)))
    user = result.scalar_one_or_none()

    if user is None:
        return ForgotPasswordResponse(message=message)

    await db.execute(
        PasswordResetToken.__table__.update()
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=datetime.now(timezone.utc))
    )
    raw_token = secrets.token_urlsafe(32)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_reset_token(raw_token),
            expires_at=datetime.now(timezone.utc)
            + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES),
        )
    )
    await db.commit()

    reset_url = f"{settings.FRONTEND_ORIGIN}/reset-password?token={quote(raw_token)}"
    if settings.RESEND_API_KEY and settings.RESEND_FROM:
        background_tasks.add_task(_send_reset_email, str(payload.email), reset_url)
        return ForgotPasswordResponse(message=message)

    if settings.ENVIRONMENT.lower() != "production":
        return ForgotPasswordResponse(
            message="Email delivery is not configured locally. Use the development reset link below.",
            reset_url=reset_url,
        )
    logger.error("Password reset email is disabled: RESEND_API_KEY or RESEND_FROM is missing")
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Password reset email is not configured. Set RESEND_API_KEY and a verified RESEND_FROM address.",
    )


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == _hash_reset_token(payload.token),
            PasswordResetToken.used_at.is_(None),
        )
    )
    reset_token = result.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if reset_token is None or reset_token.expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This reset link is invalid or has expired")

    user_result = await db.execute(select(User).where(User.id == reset_token.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This reset link is invalid or has expired")

    user.password_hash = hash_password(payload.password)
    user.password_changed_at = now
    reset_token.used_at = now
    await db.execute(
        PasswordResetToken.__table__.update()
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.id != reset_token.id,
            PasswordResetToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
    await db.commit()
    return {"message": "Your password has been reset. You can now log in."}


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister, db: AsyncSession = Depends(get_db)):
    # Pre-check both unique fields to return a specific, friendly message
    conflict_conditions = [User.phone == payload.phone]
    if payload.email:
        conflict_conditions.append(User.email == payload.email)

    existing = await db.execute(select(User).where(or_(*conflict_conditions)))
    existing_user = existing.scalar_one_or_none()
    if existing_user:
        field = "phone number" if existing_user.phone == payload.phone else "email"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with this {field} already exists",
        )

    user = User(
        name=payload.name,
        phone=payload.phone,
        email=payload.email,
        password_hash=hash_password(payload.password),
        city=payload.city,
    )
    db.add(user)

    try:
        await db.commit()
    except IntegrityError:
        # Safety net for race conditions (turns unique constraint violation into a clean 409)
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number or email already exists",
        )

    await db.refresh(user)
    return user


@router.post("/login", response_model=LoginResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(or_(User.phone == payload.identifier, User.email == payload.identifier))
    )
    user = result.scalar_one_or_none()

    # Deliberately identical error message to prevent account enumeration
    invalid_credentials = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect phone/email or password",
    )

    if user is None or not verify_password(payload.password, user.password_hash):
        raise invalid_credentials

    return LoginResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=user,
    )


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)):
    try:
        decoded = decode_token(payload.refresh_token)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    if decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    uid = uuid.UUID(decoded["sub"])
    result = await db.execute(select(User).where(User.id == uid))
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User no longer exists")

    return TokenPair(
        access_token=create_access_token(uid),
        refresh_token=create_refresh_token(uid),
    )


@router.get("/me", response_model=UserPublic)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/oauth/{provider}/login")
async def oauth_login(provider: str):
    if provider.lower() != "google":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported OAuth provider")

     # Redirect the client to the provider's authorization URL
    url = oauth_service.build_google_authorize_url()
    return RedirectResponse(url)


@router.get("/oauth/{provider}/callback")
async def oauth_callback(provider: str, code: str | None = None, error: str | None = None, db: AsyncSession = Depends(get_db)):
    """
    Google lands the user's browser here via a full top-level redirect —
    this can NEVER return JSON (the previous version did, which meant the
    tokens landed on a bare API response page and never reached the
    frontend's localStorage). Every exit path below must redirect back
    into the Next.js app instead.

    Tokens are handed off via query params to a dedicated frontend route
    (FRONTEND_ORIGIN/oauth/callback) that reads them and stores them
    client-side, then immediately scrubs them from the URL. Query-param
    handoff is a known tradeoff (tokens transiently touch browser
    history/referrers) — acceptable for an MVP, but worth hardening later
    with a short-lived one-time exchange code if this ships past hackathon
    stage.
    """
    login_page = f"{settings.FRONTEND_ORIGIN}/login"

    if provider.lower() != "google":
        return RedirectResponse(f"{login_page}?error=unsupported_provider")

    if error or not code:
        # User denied consent, or Google sent back an error — send them to
        # login with a flag instead of a raw 400 JSON page.
        return RedirectResponse(f"{login_page}?error=oauth_failed")

    try:
        # Exchange the authorization code for tokens
        token_resp = await oauth_service.exchange_google_code(code)
        access_token = token_resp.get("access_token")
        if not access_token:
            return RedirectResponse(f"{login_page}?error=oauth_failed")

        profile = await oauth_service.fetch_google_userinfo(access_token)
    except Exception:
        return RedirectResponse(f"{login_page}?error=oauth_failed")

    google_id = profile.get("sub")
    email = profile.get("email")

    # Try to find existing user by OAuth provider + ID
    result = await db.execute(
        select(User).where((User.oauth_provider == "google") & (User.oauth_id == google_id))
    )
    user = result.scalar_one_or_none()

    # If not found by OAuth ID, try by email
    if user is None and email:
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

    if user is None:
        synthetic_phone = f"g-{google_id[:15]}"
        user = User(
            name=profile.get("name") or email or "OAuth User",
            phone=synthetic_phone,
            email=email,
            password_hash=hash_password(uuid.uuid4().hex),
            city=None,
            is_verified=True,
            oauth_provider="google",
            oauth_id=google_id,
            oauth_email=email,
        )
        db.add(user)
    else:
        user.oauth_provider = "google"
        user.oauth_id = google_id
        user.oauth_email = email
        if user.email is None:
            user.email = email

    await db.commit()
    await db.refresh(user)

    access = create_access_token(user.id)
    refresh = create_refresh_token(user.id)
    return RedirectResponse(
        f"{settings.FRONTEND_ORIGIN}/oauth/callback?access_token={access}&refresh_token={refresh}"
    )
