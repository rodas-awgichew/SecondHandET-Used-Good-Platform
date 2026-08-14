from pydantic import BaseModel

from app.schemas.user import UserPublic


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class LoginResponse(TokenPair):
    user: UserPublic


class RefreshRequest(BaseModel):
    refresh_token: str