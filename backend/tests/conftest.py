"""Pytest configuration and fixtures for CivicAI backend tests."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import AsyncGenerator
from uuid import UUID

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

# Set env vars BEFORE importing any app code
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["APP_ENV"] = "test"
os.environ["DEBUG"] = "false"
os.environ["SECRET_KEY"] = "test-secret-key-not-for-production-use-1234567890"

from app.core.config import get_settings  # noqa: E402
get_settings.cache_clear()

from app.core.database import Base, get_db, reset_engine  # noqa: E402
from app.services.supabase_auth import InvalidSupabaseToken, SupabaseIdentity  # noqa: E402
reset_engine()


async def _test_verify_supabase_access_token(access_token: str, _settings) -> SupabaseIdentity:
    """Provide deterministic verified identities without network access in API tests."""
    identities = {
        "test-admin-token": SupabaseIdentity(
            id=UUID("00000000-0000-4000-8000-000000000001"),
            email="admin@test.city",
            email_confirmed_at=datetime.now(timezone.utc),
        ),
        "test-citizen-token": SupabaseIdentity(
            id=UUID("00000000-0000-4000-8000-000000000002"),
            email="citizen@test.city",
            email_confirmed_at=datetime.now(timezone.utc),
            user_metadata={"full_name": "Test Citizen"},
        ),
        "test-second-citizen-token": SupabaseIdentity(
            id=UUID("00000000-0000-4000-8000-000000000004"),
            email="second-citizen@test.city",
            email_confirmed_at=datetime.now(timezone.utc),
            user_metadata={"full_name": "Second Test Citizen"},
        ),
        "test-unconfirmed-token": SupabaseIdentity(
            id=UUID("00000000-0000-4000-8000-000000000003"),
            email="unconfirmed@test.city",
        ),
    }
    if access_token == "invalid-token" or access_token not in identities:
        raise InvalidSupabaseToken("invalid test token")
    return identities[access_token]


@pytest_asyncio.fixture
async def test_db_engine() -> AsyncGenerator[AsyncEngine, None]:
    """Provide a shared test SQLite engine with created tables."""
    import app.models  # noqa: F401

    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        echo=False,
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()


@pytest_asyncio.fixture
async def db(test_db_engine: AsyncEngine) -> AsyncGenerator[AsyncSession, None]:
    """Provide a test database session using the shared test engine."""
    factory = async_sessionmaker(test_db_engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session


@pytest_asyncio.fixture
async def client(test_db_engine: AsyncEngine) -> AsyncGenerator[AsyncClient, None]:
    """Provide an async HTTP test client using the shared test engine."""
    from app.main import app
    import app.api.dependencies as auth_dependencies

    factory = async_sessionmaker(test_db_engine, class_=AsyncSession, expire_on_commit=False)

    async def _test_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = _test_get_db
    original_verifier = auth_dependencies.verify_supabase_access_token
    auth_dependencies.verify_supabase_access_token = _test_verify_supabase_access_token

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    auth_dependencies.verify_supabase_access_token = original_verifier


@pytest_asyncio.fixture
async def seed_tenant(db: AsyncSession):
    """Create a default tenant for tests."""
    from app.models.tenant import Tenant

    tenant = Tenant(name="Test City", slug="test-city")
    db.add(tenant)
    await db.commit()
    await db.refresh(tenant)
    return tenant


@pytest_asyncio.fixture
async def seed_admin(db: AsyncSession, seed_tenant):
    """Create an admin user for tests."""
    from app.core.security import hash_password
    from app.models.enums import UserRole
    from app.models.user import User

    user = User(
        tenant_id=seed_tenant.id,
        email="admin@test.city",
        password_hash=hash_password("admin123"),
        full_name="Test Admin",
        role=UserRole.ADMIN,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@pytest_asyncio.fixture
async def admin_token(seed_admin) -> str:
    """Return a deterministic token handled by the Supabase test verifier."""
    return "test-admin-token"


@pytest_asyncio.fixture
async def auth_headers(admin_token: str) -> dict[str, str]:
    """Authorization headers with admin token."""
    return {"Authorization": f"Bearer {admin_token}"}


@pytest_asyncio.fixture
async def citizen_headers() -> dict[str, str]:
    """Authorization headers with a deterministic citizen token."""
    return {"Authorization": "Bearer test-citizen-token"}
