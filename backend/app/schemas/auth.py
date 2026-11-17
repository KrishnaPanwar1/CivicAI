"""Authentication request/response schemas."""

from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    """Login credentials."""

    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    """New citizen registration."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    preferred_language: str = Field(default="en", max_length=5)


class RefreshRequest(BaseModel):
    """Refresh token request."""

    refresh_token: str


class GoogleAuthRequest(BaseModel):
    """Google OAuth sign-in request."""

    email: EmailStr
    full_name: str
    avatar_url: str | None = None
    credential: str | None = None


class TokenResponse(BaseModel):
    """JWT token pair response."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
