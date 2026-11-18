"""Tests for Supabase Auth profile provisioning and validation."""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.models.user import User


def test_user_datetime_columns_match_timezone_aware_database():
    """User timestamps must bind as timestamptz for PostgreSQL."""
    for column_name in ("created_at", "updated_at"):
        assert User.__table__.c[column_name].type.timezone is True


@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    """Health endpoint confirms that the API and database are available."""
    resp = await client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "healthy"


@pytest.mark.asyncio
async def test_get_me_links_existing_profile(client: AsyncClient, admin_token: str, seed_admin):
    """A verified Supabase identity links to its existing application role."""
    resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == seed_admin.id
    assert data["email"] == "admin@test.city"
    assert data["role"] == "admin"


@pytest.mark.asyncio
async def test_get_me_creates_citizen_profile(client: AsyncClient, seed_tenant):
    """A verified first-time Auth user gets a least-privilege citizen profile."""
    resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer test-citizen-token"},
    )

    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "citizen@test.city"
    assert data["full_name"] == "Test Citizen"
    assert data["role"] == "citizen"
    assert data["tenant_id"] == seed_tenant.id


@pytest.mark.asyncio
async def test_get_me_requires_authentication(client: AsyncClient):
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me_rejects_invalid_supabase_token(client: AsyncClient):
    resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid-token"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me_requires_confirmed_email(client: AsyncClient):
    resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer test-unconfirmed-token"},
    )
    assert resp.status_code == 403
