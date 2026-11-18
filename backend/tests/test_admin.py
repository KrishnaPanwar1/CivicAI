"""Tests for Admin Command Center and analytics endpoints."""

from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_admin_analytics_and_daily_brief(client: AsyncClient, admin_token: str):
    """Verify that analytics and AI daily brief return expected JSON structures."""
    # 1. Analytics
    resp = await client.get("/api/v1/admin/analytics")
    assert resp.status_code == 200
    data = resp.json()
    assert "kpis" in data
    assert "total_complaints" in data["kpis"]
    assert "sla_compliance_rate" in data["kpis"]
    assert "ward_breakdown" in data
    assert "department_breakdown" in data

    # 2. Daily Brief
    brief_resp = await client.get(
        "/api/v1/admin/daily-brief",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert brief_resp.status_code == 200
    brief_data = brief_resp.json()
    assert "summary" in brief_data
    assert "action_items" in brief_data
    assert brief_data["city"] == "Test City"

    # 3. Geo Layers
    geo_resp = await client.get("/api/v1/admin/geo-layers")
    assert geo_resp.status_code == 200
    geo_data = geo_resp.json()
    assert "complaints" in geo_data
    assert "wards" in geo_data
    assert "hotspots" in geo_data
    assert geo_data["complaints"]["type"] == "FeatureCollection"

    # 4. Reports (CSV, HTML, PDF)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    csv_resp = await client.get("/api/v1/admin/reports/csv", headers=admin_headers)
    assert csv_resp.status_code == 200
    assert "Tracking ID" in csv_resp.text

    html_resp = await client.get("/api/v1/admin/reports/html", headers=admin_headers)
    assert html_resp.status_code == 200
    assert "Executive Civic Intelligence" in html_resp.text

    pdf_resp = await client.get("/api/v1/admin/reports/pdf", headers=admin_headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert len(pdf_resp.content) > 1000  # valid PDF binary
