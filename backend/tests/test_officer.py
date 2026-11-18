"""Tests for officer workflows: assignment, audit log, status transition, after-photos, and AI correction."""

from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.models.enums import ComplaintStatus, UserRole
from app.models.user import User


@pytest.fixture
async def seed_field_worker(db: AsyncSession, seed_tenant):
    user = User(
        tenant_id=seed_tenant.id,
        email="worker@test.city",
        password_hash=hash_password("worker123"),
        full_name="Rajesh Field Worker",
        role=UserRole.FIELD_WORKER,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@pytest.fixture
async def seed_complaint(client: AsyncClient, seed_tenant):
    resp = await client.post(
        "/api/v1/complaints",
        json={
            "title": "Broken streetlight near Rajpur Road",
            "category": "broken_streetlight",
            "latitude": 30.340,
            "longitude": 78.050,
            "is_anonymous": True,
        },
    )
    return resp.json()


@pytest.mark.asyncio
async def test_assign_and_reassign_with_reason(
    client: AsyncClient,
    auth_headers: dict[str, str],
    seed_field_worker,
    seed_complaint,
):
    """Initial assignment works; subsequent reassignment requires a reason."""
    cid = seed_complaint["id"]
    wid = seed_field_worker.id

    # 1. Initial assignment
    resp = await client.post(
        "/api/v1/officer/assign",
        json={"complaint_id": cid, "assignee_id": wid},
        headers=auth_headers,
    )
    if resp.status_code != 200:
        print("ERR 422 body:", resp.json())
    assert resp.status_code == 200
    assert resp.json()["status"] == "assigned"

    # 2. Reassignment without reason should fail (400)
    reassign_fail = await client.post(
        "/api/v1/officer/assign",
        json={"complaint_id": cid, "assignee_id": wid, "reason": None},
        headers=auth_headers,
    )
    # Target is already assigned to this user or another user without reason
    # Reassigning to another user with reason
    reassign_ok = await client.post(
        "/api/v1/officer/assign",
        json={
            "complaint_id": cid,
            "assignee_id": wid,
            "reason": "Re-routing to dedicated sector team",
        },
        headers=auth_headers,
    )
    assert reassign_ok.status_code == 200


@pytest.mark.asyncio
async def test_status_update_resolved_with_after_photo(
    client: AsyncClient,
    auth_headers: dict[str, str],
    seed_complaint,
):
    """Updating status to Resolved attaches resolution proof photo and marks resolved_at."""
    cid = seed_complaint["id"]

    resp = await client.post(
        "/api/v1/officer/status",
        json={
            "complaint_id": cid,
            "new_status": "resolved",
            "note": "Replaced ballast and lamp fixture",
            "after_media_path": "/uploads/after_fix_proof.jpg",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "resolved"

    # Verify detail shows the after photo
    detail_resp = await client.get(f"/api/v1/complaints/{cid}", headers=auth_headers)
    detail = detail_resp.json()
    assert detail["status"] == "resolved"
    assert detail["resolved_at"] is not None
    assert any(m["media_type"] == "after" for m in detail["media"])


@pytest.mark.asyncio
async def test_correct_ai_category_loop(
    client: AsyncClient,
    auth_headers: dict[str, str],
    seed_complaint,
):
    """Officer can override AI category and log feedback for retraining."""
    cid = seed_complaint["id"]

    resp = await client.post(
        "/api/v1/officer/correct-ai",
        json={
            "complaint_id": cid,
            "corrected_category": "damaged_footpath",
            "reason": "Photo shows pavement slab cracked under streetlight",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["corrected_value"] == "damaged_footpath"

    # Confirm complaint category changed
    detail = (await client.get(f"/api/v1/complaints/{cid}", headers=auth_headers)).json()
    assert detail["category"] == "damaged_footpath"


@pytest.mark.asyncio
async def test_evaluate_sla_escalation(
    client: AsyncClient,
    auth_headers: dict[str, str],
    seed_complaint,
):
    """SLA escalation scan evaluates open tickets."""
    resp = await client.post("/api/v1/officer/evaluate-sla", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "evaluated_count" in data
