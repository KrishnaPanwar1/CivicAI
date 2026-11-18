"""Verify Supabase Auth access tokens and normalize their user profile."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

import httpx
from pydantic import BaseModel, EmailStr, Field, ValidationError

from app.core.config import Settings


class SupabaseAuthUnavailable(Exception):
    """Raised when Supabase Auth cannot validate a token."""


class InvalidSupabaseToken(Exception):
    """Raised when Supabase Auth rejects an access token."""


class SupabaseIdentity(BaseModel):
    """Minimal verified identity returned by Supabase Auth."""

    id: UUID
    email: EmailStr
    email_confirmed_at: datetime | None = None
    confirmed_at: datetime | None = None
    user_metadata: dict[str, Any] = Field(default_factory=dict)

    @property
    def email_is_confirmed(self) -> bool:
        return self.email_confirmed_at is not None or self.confirmed_at is not None


async def verify_supabase_access_token(
    access_token: str,
    settings: Settings,
) -> SupabaseIdentity:
    """Validate a bearer token against Supabase Auth's user endpoint."""
    if not settings.supabase_url or not settings.supabase_publishable_key:
        raise SupabaseAuthUnavailable("Supabase Auth is not configured")

    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {access_token}",
    }

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
            response = await client.get(url, headers=headers)
    except httpx.TimeoutException as exc:
        raise SupabaseAuthUnavailable("Supabase Auth request timed out") from exc
    except httpx.RequestError as exc:
        raise SupabaseAuthUnavailable("Supabase Auth could not be reached") from exc

    if response.status_code in (401, 403):
        raise InvalidSupabaseToken("Supabase rejected the access token")
    if response.status_code >= 400:
        raise SupabaseAuthUnavailable(
            f"Supabase Auth returned HTTP {response.status_code}"
        )

    try:
        return SupabaseIdentity.model_validate(response.json())
    except (TypeError, ValueError, ValidationError) as exc:
        raise SupabaseAuthUnavailable("Supabase Auth returned an invalid user profile") from exc
