"""Authentication service: login, register, refresh, token management."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.models.enums import UserRole


class AuthService:
    """Handles authentication business logic."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def authenticate(self, email: str, password: str) -> User | None:
        """Verify credentials and return the user, or None."""
        stmt = select(User).where(User.email == email, User.is_active == True)
        result = await self.db.execute(stmt)
        user = result.scalar_one_or_none()

        if user is None or not verify_password(password, user.password_hash):
            return None

        return user

    async def register_citizen(
        self,
        *,
        email: str,
        password: str,
        full_name: str,
        phone: str | None = None,
        tenant_id: int = 1,
        preferred_language: str = "en",
    ) -> User:
        """Register a new citizen account.

        Raises:
            ValueError: If the email is already taken.
        """
        # Check for existing user
        stmt = select(User).where(User.email == email)
        result = await self.db.execute(stmt)
        if result.scalar_one_or_none() is not None:
            raise ValueError("Email already registered")

        user = User(
            tenant_id=tenant_id,
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            phone=phone,
            role=UserRole.CITIZEN,
            preferred_language=preferred_language,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def authenticate_or_register_google(
        self,
        *,
        email: str,
        full_name: str,
        avatar_url: str | None = None,
        tenant_id: int = 1,
    ) -> User:
        """Authenticate an existing user with Google, or register a new citizen account."""
        import secrets

        stmt = select(User).where(User.email == email)
        result = await self.db.execute(stmt)
        user = result.scalar_one_or_none()

        if user is None:
            user = User(
                tenant_id=tenant_id,
                email=email,
                password_hash=hash_password(secrets.token_urlsafe(16)),
                full_name=full_name,
                avatar_url=avatar_url,
                role=UserRole.CITIZEN,
                preferred_language="en",
                civic_points=50,
            )
            self.db.add(user)
            await self.db.flush()
            await self.db.refresh(user)
        else:
            if avatar_url and not user.avatar_url:
                user.avatar_url = avatar_url
                await self.db.flush()
                await self.db.refresh(user)

        return user

    def create_tokens(self, user: User) -> dict:
        """Create access + refresh token pair for a user."""
        from app.core.config import get_settings
        settings = get_settings()

        token_data = {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role,
            "tenant_id": user.tenant_id,
        }

        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": settings.access_token_expire_minutes * 60,
        }

    async def refresh_tokens(self, refresh_token: str) -> dict | None:
        """Validate a refresh token and issue a new token pair.

        Returns None if the token is invalid or the user is deactivated.
        """
        try:
            payload = decode_token(refresh_token)
        except Exception:
            return None

        if payload.get("type") != "refresh":
            return None

        user_id = int(payload["sub"])
        stmt = select(User).where(User.id == user_id, User.is_active == True)
        result = await self.db.execute(stmt)
        user = result.scalar_one_or_none()

        if user is None:
            return None

        return self.create_tokens(user)

    async def get_user_by_id(self, user_id: int) -> User | None:
        """Fetch a user by ID."""
        stmt = select(User).where(User.id == user_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()
