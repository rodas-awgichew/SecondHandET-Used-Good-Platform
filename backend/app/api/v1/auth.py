import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.core.security import (
    JWTError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import LoginResponse, RefreshRequest, TokenPair
from app.schemas.user import UserLogin, UserPublic, UserRegister
from fastapi.responses import RedirectResponse
from app.services import oauth as oauth_service

router = APIRouter()


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister, db: AsyncSession = Depends(get_db)):
    # Check phone uniqueness ourselves first
    existing = await db.execute(select(User).where(User.phone == payload.phone))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists",
        )

    user = User(
        name=payload.name,
        phone=payload.phone,
        email=payload.email,
        password_hash=hash_password(payload.password),
        city=payload.city,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)  # populates server-generated fields: id, created_at

    return user


@router.post("/login", response_model=LoginResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == payload.phone))
    user = result.scalar_one_or_none()

    # Deliberately identical error whether the phone doesn't exist or the
    # password is wrong — telling an attacker "that phone isn't registered"
    # would let them enumerate real accounts.
    invalid_credentials = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect phone number or password",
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

    user_id = decoded["sub"]

    # Confirm the user still exists 
    uid = uuid.UUID(user_id)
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


@router.get("/oauth/{provider}/callback", response_model=LoginResponse)
async def oauth_callback(provider: str, code: str | None = None, db: AsyncSession = Depends(get_db)):
    if provider.lower() != "google":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported OAuth provider")

    if not code:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing authorization code")

    try:
        # Exchange the authorization code for tokens
        token_resp = await oauth_service.exchange_google_code(code)
        access_token = token_resp.get("access_token")
        if not access_token:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to fetch access token from provider")

        profile = await oauth_service.fetch_google_userinfo(access_token)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"OAuth authentication failed: {str(e)}")

    google_id = profile.get("sub")  # Google's unique user ID
    email = profile.get("email")

    # Try to find existing user by OAuth provider + ID
    user = None
    result = await db.execute(
        select(User).where((User.oauth_provider == "google") & (User.oauth_id == google_id))
    )
    user = result.scalar_one_or_none()

    # If not found by OAuth ID, try by email
    if user is None and email:
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

    # If no user exists, create one with OAuth fields
    if user is None:
        # phone is required by schema; use a stable synthetic value
        synthetic_phone = f"oauth-google-{google_id[:15]}"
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
        # Update existing user with OAuth fields (in case they're missing or changed)
        user.oauth_provider = "google"
        user.oauth_id = google_id
        user.oauth_email = email
        if user.email is None:
            user.email = email

    await db.commit()
    await db.refresh(user)

    return LoginResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=user,
    )