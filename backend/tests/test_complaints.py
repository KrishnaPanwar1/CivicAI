"""Tests for file upload, complaint filing, tracking, upvoting, and citizen verification."""

from __future__ import annotations

import io
import pytest
from httpx import AsyncClient
from PIL import Image


def _create_dummy_image_bytes(format="JPEG", size=(100, 100)) -> bytes:
    img = Image.new("RGB", size, color=(200, 100, 50))
    buf = io.BytesIO()
    img.save(buf, format=format)
    return buf.getvalue()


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
async def test_citizen_verify_and_reopen_flow(client: AsyncClient, seed_tenant, auth_headers):
    """Citizen verifies resolved complaint with rating or reopens it."""
    # 1. Create complaint
    create_resp = await client.post(
        "/api/v1/complaints",
        json={
            "title": "Broken water pipeline leaking clean water",
            "category": "water_leakage",
            "latitude": 30.315,
            "longitude": 78.030,
            "is_anonymous": True,
        },
    )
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
    )
    assert verify_resp.status_code == 200
    detail = verify_resp.json()
    assert detail["status"] == "verified"
    assert detail["citizen_rating"] == 5

    # 4. If unsatisfied, can reopen ticket
    reopen_resp = await client.post(
        f"/api/v1/complaints/{cid}/verify",
        json={"rating": 1, "feedback": "Leaking again this morning", "reopen": True},
    )
    assert reopen_resp.status_code == 200
    reopen_detail = reopen_resp.json()
    assert reopen_detail["status"] == "reopened"
