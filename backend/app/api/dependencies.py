"""FastAPI dependencies for auth, RBAC, and database access."""

from __future__ import annotations

import logging
import secrets
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.config import get_settings
from app.core.security import hash_password
from app.models.enums import UserRole
from app.models.tenant import Tenant
from app.models.user import User
from app.services.supabase_auth import (
    InvalidSupabaseToken,
    SupabaseAuthUnavailable,
    verify_supabase_access_token,
)

# ── Security scheme ──
_bearer_scheme = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)


async def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    """Extract and validate the current user from the JWT bearer token.

    Raises:
        HTTPException 401: If no token, expired, or invalid.
        HTTPException 401: If user not found or deactivated.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        identity = await verify_supabase_access_token(
            credentials.credentials,
            get_settings(),
        )
    except InvalidSupabaseToken:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except SupabaseAuthUnavailable as exc:
        logger.warning("Supabase Auth validation failed (%s)", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service unavailable",
        ) from exc

    if not identity.email_is_confirmed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Confirm your email address before continuing",
        )

    auth_id = str(identity.id)
    email = str(identity.email).strip().lower()
    result = await db.execute(
        select(User).where(User.supabase_auth_id == auth_id)
    )
    user = result.scalar_one_or_none()

    if user is None:
        result = await db.execute(
            select(User).where(func.lower(User.email) == email)
        )
        user = result.scalar_one_or_none()

        if user is not None:
            if user.supabase_auth_id and user.supabase_auth_id != auth_id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This profile is already linked to another account",
                )
            try:
                async with db.begin_nested():
                    user.supabase_auth_id = auth_id
                    await db.flush()
            except IntegrityError as exc:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This profile is already linked to another account",
                ) from exc
        else:
            result = await db.execute(
                select(Tenant)
                .where(Tenant.is_active.is_(True))
                .order_by(Tenant.id)
                .limit(1)
            )
            tenant = result.scalar_one_or_none()
            if tenant is None:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="No active city tenant is configured",
                )

            metadata = identity.user_metadata
            display_name = (
                metadata.get("full_name")
                or metadata.get("name")
                or email.split("@", maxsplit=1)[0]
            )
            if not isinstance(display_name, str):
                display_name = email.split("@", maxsplit=1)[0]

            user = User(
                tenant_id=tenant.id,
                supabase_auth_id=auth_id,
                email=email,
                password_hash=hash_password(secrets.token_urlsafe(32)),
                full_name=display_name[:100],
                role=UserRole.CITIZEN,
                phone=metadata.get("phone")[:20] if isinstance(metadata.get("phone"), str) else None,
            )
            try:
                async with db.begin_nested():
                    db.add(user)
                    await db.flush()
            except IntegrityError as exc:
                result = await db.execute(
                    select(User).where(User.supabase_auth_id == auth_id)
                )
                user = result.scalar_one_or_none()
                if user is None:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="A profile already exists for this account",
                    ) from exc
    elif user.email.lower() != email:
        result = await db.execute(
            select(User).where(
                func.lower(User.email) == email,
                User.id != user.id,
            )
        )
        if result.scalar_one_or_none() is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email address is already associated with another profile",
            )
        user.email = email

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
        )

    return user


async def get_optional_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User | None:
    """Like get_current_user, but returns None for anonymous access."""
    if credentials is None:
        return None
    try:
        return await get_current_user(credentials, db)
    except HTTPException as exc:
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            return None
        raise


def require_roles(*allowed_roles: UserRole):
    """Dependency factory checking that the current user has one of the allowed roles."""
    roles_set = set(allowed_roles)

    async def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles_set:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.role}' not authorized. Required: {', '.join(roles_set)}",
            )
        return user

    return _checker


# ── Pre-built role dependencies ──

RequireAdmin = Annotated[User, Depends(require_roles(UserRole.ADMIN))]
RequireOfficer = Annotated[
    User, Depends(require_roles(UserRole.ADMIN, UserRole.OFFICER))
]
RequireFieldWorker = Annotated[
    User,
    Depends(require_roles(UserRole.ADMIN, UserRole.OFFICER, UserRole.FIELD_WORKER)),
]
RequireAuthenticated = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]

# ── Database dependency shorthand ──
DbSession = Annotated[AsyncSession, Depends(get_db)]
