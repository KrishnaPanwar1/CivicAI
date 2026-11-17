"""Tests for authentication endpoints."""

from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    """Health endpoint returns 200 with status ok."""
    resp = await client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "healthy"


@pytest.mark.asyncio
async def test_register_citizen(client: AsyncClient):
    """Register a new citizen and receive tokens."""
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "citizen@test.city",
            "password": "password123",
            "full_name": "Test Citizen",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_register_duplicate_email(client: AsyncClient):
    """Registering with an existing email returns 409."""
    payload = {
        "email": "dup@test.city",
        "password": "password123",
        "full_name": "First User",
    }
    resp1 = await client.post("/api/v1/auth/register", json=payload)
    assert resp1.status_code == 201

    resp2 = await client.post("/api/v1/auth/register", json=payload)
    assert resp2.status_code == 409


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    """Login with valid credentials returns tokens."""
    # First register
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "login@test.city",
            "password": "password123",
            "full_name": "Login User",
        },
    )

    # Then login
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "login@test.city", "password": "password123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient):
    """Login with wrong password returns 401."""
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "wrong@test.city",
            "password": "password123",
            "full_name": "Wrong Pass",
        },
    )

    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "wrong@test.city", "password": "badpassword"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_login_nonexistent_email(client: AsyncClient):
    """Login with unknown email returns 401."""
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@test.city", "password": "password123"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me_authenticated(client: AsyncClient):
    """GET /auth/me with valid token returns user info."""
    # Register to get token
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "me@test.city",
            "password": "password123",
            "full_name": "Me User",
        },
    )
    token = resp.json()["access_token"]

    # Get profile
    resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "me@test.city"
    assert data["full_name"] == "Me User"
    assert data["role"] == "citizen"


@pytest.mark.asyncio
async def test_get_me_unauthenticated(client: AsyncClient):
    """GET /auth/me without token returns 401."""
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token(client: AsyncClient):
    """Refresh a valid token to get a new pair."""
    # Register to get tokens
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "refresh@test.city",
            "password": "password123",
            "full_name": "Refresh User",
        },
    )
    refresh_token = resp.json()["refresh_token"]

    # Refresh
    resp = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data


@pytest.mark.asyncio
async def test_refresh_invalid_token(client: AsyncClient):
    """Refresh with an invalid token returns 401."""
    resp = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": "invalid.token.here"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_google_auth_new_citizen(client: AsyncClient):
    """Google auth creates a new citizen account if it doesn't exist."""
    resp = await client.post(
        "/api/v1/auth/google",
        json={
            "email": "google.citizen@example.com",
            "full_name": "Google Citizen",
            "avatar_url": "https://lh3.googleusercontent.com/a/default-user",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data

    # Verify profile
    me_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {data['access_token']}"},
    )
    assert me_resp.status_code == 200
    profile = me_resp.json()
    assert profile["email"] == "google.citizen@example.com"
    assert profile["role"] == "citizen"
    assert profile["civic_points"] == 50
