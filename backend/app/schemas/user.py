"""User schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    """Create a new user (admin action)."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    role: str = Field(default="citizen", description="User role")
    department_id: int | None = None
    ward_id: int | None = None
    preferred_language: str = Field(default="en", max_length=5)


class UserUpdate(BaseModel):
    """Update user profile."""

    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    preferred_language: str | None = Field(default=None, max_length=5)
    avatar_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None
    department_id: int | None = None
    ward_id: int | None = None


class UserResponse(BaseModel):
    """User response (no password hash)."""

    id: int
    tenant_id: int
    email: str
    full_name: str
    phone: str | None = None
    role: str
    department_id: int | None = None
    ward_id: int | None = None
    is_active: bool
    civic_points: int = 0
    avatar_url: str | None = None
    preferred_language: str = "en"
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserBriefResponse(BaseModel):
    """Minimal user info for embedding in other responses."""

    id: int
    full_name: str
    role: str
    avatar_url: str | None = None

    model_config = ConfigDict(from_attributes=True)
