"""Tests for file upload, complaint filing, tracking, upvoting, and citizen verification."""

from __future__ import annotations

import io

import pytest
from httpx import AsyncClient
from PIL import Image

from app.models.complaint import Complaint, ComplaintEvent, ComplaintMedia


def _create_dummy_image_bytes(format="JPEG", size=(100, 100)) -> bytes:
    img = Image.new("RGB", size, color=(200, 100, 50))
    buf = io.BytesIO()
    img.save(buf, format=format)
    return buf.getvalue()


def test_complaint_datetime_columns_match_timezone_aware_database():
    """Complaint timestamps must bind as timestamptz for PostgreSQL."""
    complaint_columns = Complaint.__table__.c
    for column_name in ("sla_deadline", "created_at", "updated_at", "resolved_at", "closed_at"):
        assert complaint_columns[column_name].type.timezone is True

    assert ComplaintMedia.__table__.c.created_at.type.timezone is True
    assert ComplaintEvent.__table__.c.created_at.type.timezone is True


@pytest.mark.asyncio
async def test_file_upload_valid_image(client: AsyncClient):
    """Uploading a JPEG image returns file path and metadata."""
    img_bytes = _create_dummy_image_bytes()
    files = {"file": ("test_pothole.jpg", img_bytes, "image/jpeg")}
    resp = await client.post("/api/v1/files/upload", files=files)
    assert resp.status_code == 201
    data = resp.json()
    assert "file_path" in data
    assert data["mime_type"] == "image/jpeg"
    assert "image_hash" in data


@pytest.mark.asyncio
async def test_file_upload_invalid_file(client: AsyncClient):
    """Uploading non-image binary returns 400."""
    fake_bytes = b"NOT_AN_IMAGE_FILE_JUST_RANDOM_TEXT"
    files = {"file": ("malicious.exe", fake_bytes, "application/octet-stream")}
    resp = await client.post("/api/v1/files/upload", files=files)
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_create_and_track_complaint(client: AsyncClient, seed_tenant):
    """File a complaint anonymously and retrieve it via public tracking ID."""
    img_bytes = _create_dummy_image_bytes()
    upload_resp = await client.post(
        "/api/v1/files/upload",
        files={"file": ("pothole.jpg", img_bytes, "image/jpeg")},
    )
    assert upload_resp.status_code == 201
    media_info = upload_resp.json()

    complaint_payload = {
        "title": "Deep dangerous pothole near Clock Tower",
        "description": "Two vehicles damaged today. Needs immediate patch.",
        "category": "pothole_road_damage",
        "latitude": 30.325,
        "longitude": 78.035,
        "is_anonymous": True,
        "media_items": [media_info],
    }
    resp = await client.post("/api/v1/complaints", json=complaint_payload)
    assert resp.status_code == 201
    created = resp.json()
    assert created["tracking_id"].startswith("CVC-")
    assert created["category"] == "pothole_road_damage"
    assert created["status"] == "submitted"
    assert created["affected_count"] == 1

    tracking_id = created["tracking_id"]
    complaint_id = created["id"]

    track_resp = await client.get(f"/api/v1/complaints/track/{tracking_id}")
    assert track_resp.status_code == 200
    detail = track_resp.json()
    assert detail["tracking_id"] == tracking_id
    assert len(detail["media"]) == 1
    assert len(detail["events"]) >= 1
    assert detail["events"][0]["event_type"] == "status_change"

    qr_resp = await client.get(f"/api/v1/complaints/{complaint_id}/qr")
    assert qr_resp.status_code == 200
    assert qr_resp.headers["content-type"] == "image/png"


@pytest.mark.asyncio
async def test_upvote_complaint(client: AsyncClient, seed_tenant):
    """Citizen can upvote a complaint and increase affected_count."""
    create_resp = await client.post(
        "/api/v1/complaints",
        json={
            "title": "Overflowing garbage bin at Paltan Bazaar",
            "category": "overflowing_bin",
            "latitude": 30.320,
            "longitude": 78.030,
            "is_anonymous": True,
        },
    )
    assert create_resp.status_code == 201
    cid = create_resp.json()["id"]

    up_resp1 = await client.post(
        f"/api/v1/complaints/{cid}/upvote",
        json={"session_id": "session-citizen-1"},
    )
    assert up_resp1.status_code == 200
    assert up_resp1.json()["affected_count"] == 2


@pytest.mark.asyncio
async def test_citizen_verify_and_reopen_flow(
    client: AsyncClient,
    seed_tenant,
    auth_headers: dict[str, str],
    citizen_headers: dict[str, str],
):
    """Citizen verifies resolved complaint with rating or reopens it."""
    profile_resp = await client.get("/api/v1/auth/me", headers=citizen_headers)
    assert profile_resp.status_code == 200

    # 1. Create complaint
    create_resp = await client.post(
        "/api/v1/complaints",
        json={
            "title": "Broken water pipeline leaking clean water",
            "category": "water_leakage",
            "latitude": 30.315,
            "longitude": 78.030,
        },
        headers=citizen_headers,
    )
    assert create_resp.status_code == 201
    cid = create_resp.json()["id"]

    # 2. Officer marks resolved
    await client.post(
        "/api/v1/officer/status",
        json={"complaint_id": cid, "new_status": "resolved"},
        headers=auth_headers,
    )

    # 3. Citizen verifies with 5-star rating
    verify_resp = await client.post(
        f"/api/v1/complaints/{cid}/verify",
        json={"rating": 5, "feedback": "Excellent repair work, completely fixed!"},
        headers=citizen_headers,
    )
    assert verify_resp.status_code == 200
    detail = verify_resp.json()
    assert detail["status"] == "verified"
    assert detail["citizen_rating"] == 5

    # 4. If unsatisfied, can reopen ticket
    reopen_resp = await client.post(
        f"/api/v1/complaints/{cid}/verify",
        json={"rating": 1, "feedback": "Leaking again this morning", "reopen": True},
        headers=citizen_headers,
    )
    assert reopen_resp.status_code == 200
    reopen_detail = reopen_resp.json()
    assert reopen_detail["status"] == "reopened"


@pytest.mark.asyncio
async def test_citizen_cannot_verify_another_citizens_complaint(
    client: AsyncClient,
    citizen_headers: dict[str, str],
    seed_tenant,
):
    """Verification requires the authenticated citizen to own the complaint."""
    second_citizen_headers = {"Authorization": "Bearer test-second-citizen-token"}
    await client.get("/api/v1/auth/me", headers=citizen_headers)
    await client.get("/api/v1/auth/me", headers=second_citizen_headers)
    create_resp = await client.post(
        "/api/v1/complaints",
        headers=second_citizen_headers,
        json={
            "title": "Blocked drainage near the community hall",
            "category": "waterlogging_drain_blockage",
            "latitude": 30.315,
            "longitude": 78.030,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    complaint_id = create_resp.json()["id"]

    resp = await client.post(
        f"/api/v1/complaints/{complaint_id}/verify",
        headers=citizen_headers,
        json={"rating": 4, "feedback": "Looks good"},
    )

    assert resp.status_code == 403
