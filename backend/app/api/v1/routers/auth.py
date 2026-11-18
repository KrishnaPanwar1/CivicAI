"""Application profile endpoint for Supabase-authenticated users."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.dependencies import RequireAuthenticated
from app.schemas.user import UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(user: RequireAuthenticated) -> UserResponse:
    """Get or create the application profile for the verified Supabase user."""
    return UserResponse.model_validate(user)
