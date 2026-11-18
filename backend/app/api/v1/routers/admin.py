"""Admin Command Center and Analytics API Router."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import HTMLResponse
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.api.dependencies import DbSession, OptionalUser, RequireAdmin
from app.models.complaint import Complaint
from app.models.department import Department
from app.models.enums import ComplaintStatus, Priority, UserRole
from app.models.tenant import Tenant
from app.models.ward import Ward
from app.services.report_service import ReportService
from ml.detectors.hotspot_detector import HotspotDetector

router = APIRouter(prefix="/admin", tags=["admin-command-center"])


@router.get("/analytics")
async def get_analytics(
    db: DbSession,
    days: int = Query(default=30, ge=1, le=365),
    user: OptionalUser = None,
) -> dict[str, Any]:
    """Retrieve city-wide KPI metrics, ward risks, and department SLA performance."""
    if user is None:
        tenant_result = await db.execute(
            select(Tenant.id)
            .where(Tenant.is_active.is_(True))
            .order_by(Tenant.id)
            .limit(1)
        )
        tenant_id = tenant_result.scalar_one_or_none() or 0
    else:
        tenant_id = user.tenant_id
    period_start = datetime.now(timezone.utc) - timedelta(days=days)

    # 1. Total counts by status
    total_result = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
        )
    )
    total_complaints = total_result.scalar() or 0

    resolved_result = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
            Complaint.status.in_([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED])
        )
    )
    resolved_complaints = resolved_result.scalar() or 0

    in_progress_result = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
            Complaint.status == ComplaintStatus.IN_PROGRESS,
        )
    )
    in_progress_complaints = in_progress_result.scalar() or 0

    breached_result = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
            Complaint.is_sla_breached == True,  # noqa: E712
        )
    )
    sla_breach_count = breached_result.scalar() or 0

    # 2. SLA compliance rate
    sla_compliance_rate = 100.0
    if total_complaints > 0:
        sla_compliance_rate = round(max(0.0, 100.0 - (sla_breach_count / total_complaints * 100.0)), 1)

    # 3. Citizen satisfaction average
    rating_result = await db.execute(
        select(func.avg(Complaint.citizen_rating)).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
            Complaint.citizen_rating.isnot(None),
        )
    )
    avg_rating = rating_result.scalar()
    citizen_satisfaction = round(float(avg_rating), 1) if avg_rating is not None else 0.0

    # 4. Avg resolution time in hours
    res_complaints_res = await db.execute(
        select(Complaint.created_at, Complaint.resolved_at).where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
            Complaint.resolved_at.isnot(None),
        ).limit(500)
    )
    res_rows = res_complaints_res.all()
    avg_resolution_hours = 0.0
    if res_rows:
        durations = [
            (row[1] - row[0]).total_seconds() / 3600.0
            for row in res_rows
            if row[1] and row[0] and row[1] >= row[0]
        ]
        if durations:
            avg_resolution_hours = round(sum(durations) / len(durations), 1)

    # 5. Category breakdown
    cat_query = await db.execute(
        select(Complaint.category, func.count(Complaint.id))
        .where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
        )
        .group_by(Complaint.category)
        .order_by(func.count(Complaint.id).desc())
    )
    category_counts = []
    for cat, count in cat_query.all():
        pct = round((count / total_complaints * 100.0), 1) if total_complaints > 0 else 0
        category_counts.append({
            "category": cat,
            "count": count,
            "percentage": pct,
        })

    # 6. Priority breakdown
    pri_query = await db.execute(
        select(Complaint.priority, func.count(Complaint.id))
        .where(
            Complaint.tenant_id == tenant_id,
            Complaint.created_at >= period_start,
        )
        .group_by(Complaint.priority)
    )
    priority_counts = {pri: count for pri, count in pri_query.all()}

    # 7. Ward breakdown with risk level
    wards_res = await db.execute(
        select(Ward).where(Ward.tenant_id == tenant_id).order_by(Ward.code)
    )
    all_wards = wards_res.scalars().all()

    ward_breakdown = []
    for w in all_wards:
        w_total_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.ward_id == w.id,
            )
        )
        w_total = w_total_res.scalar() or 0

        w_breach_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.ward_id == w.id, Complaint.is_sla_breached == True  # noqa: E712
            )
        )
        w_breached = w_breach_res.scalar() or 0

        w_resolved_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.ward_id == w.id,
                Complaint.status.in_([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
            )
        )
        w_resolved = w_resolved_res.scalar() or 0

        # Risk scoring
        risk_level = "low"
        if w_breached >= 5 or w_total >= 30:
            risk_level = "high"
        elif w_breached >= 2 or w_total >= 15:
            risk_level = "medium"

        ward_breakdown.append({
            "ward_id": w.id,
            "ward_code": w.code,
            "ward_name": w.name,
            "total_complaints": w_total,
            "resolved_complaints": w_resolved,
            "breached_complaints": w_breached,
            "risk_level": risk_level,
        })

    # 8. Department breakdown
    depts_res = await db.execute(
        select(Department)
        .where(Department.tenant_id == tenant_id)
        .order_by(Department.name)
    )
    all_depts = depts_res.scalars().all()

    department_breakdown = []
    for d in all_depts:
        d_total_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.department_id == d.id,
            )
        )
        d_total = d_total_res.scalar() or 0

        d_resolved_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.department_id == d.id,
                Complaint.status.in_([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
            )
        )
        d_resolved = d_resolved_res.scalar() or 0

        d_breached_res = await db.execute(
            select(func.count(Complaint.id)).where(
                Complaint.tenant_id == tenant_id,
                Complaint.created_at >= period_start,
                Complaint.department_id == d.id, Complaint.is_sla_breached == True  # noqa: E712
            )
        )
        d_breached = d_breached_res.scalar() or 0

        department_breakdown.append({
            "department_id": d.id,
            "code": d.slug.upper(),
            "name": d.name,
            "total": d_total,
            "resolved": d_resolved,
            "breached": d_breached,
            "compliance_rate": round(100.0 - (d_breached / d_total * 100.0), 1) if d_total > 0 else 100.0,
        })

    return {
        "kpis": {
            "total_complaints": total_complaints,
            "resolved_complaints": resolved_complaints,
            "in_progress_complaints": in_progress_complaints,
            "pending_complaints": max(0, total_complaints - resolved_complaints - in_progress_complaints),
            "sla_breach_count": sla_breach_count,
            "sla_compliance_rate": sla_compliance_rate,
            "avg_resolution_hours": avg_resolution_hours,
            "citizen_satisfaction": citizen_satisfaction,
        },
        "category_breakdown": category_counts,
        "priority_breakdown": priority_counts,
        "ward_breakdown": ward_breakdown,
        "department_breakdown": department_breakdown,
    }


@router.get("/geo-layers")
async def get_geo_layers(
    db: DbSession,
    status_filter: str | None = None,
    category_filter: str | None = None,
    user: OptionalUser = None,
) -> dict[str, Any]:
    """Return map layers: GeoJSON complaints, ward choropleth polygons, and ML hotspot clusters."""
    if user is None:
        tenant_result = await db.execute(
            select(Tenant.id)
            .where(Tenant.is_active.is_(True))
            .order_by(Tenant.id)
            .limit(1)
        )
        tenant_id = tenant_result.scalar_one_or_none() or 0
    else:
        tenant_id = user.tenant_id
    is_staff = user is not None and user.role in {
        UserRole.ADMIN,
        UserRole.OFFICER,
        UserRole.FIELD_WORKER,
    }

    # 1. Fetch complaints
    stmt = (
        select(Complaint)
        .where(Complaint.tenant_id == tenant_id)
        .options(selectinload(Complaint.ward))
        .order_by(Complaint.created_at.desc())
        .limit(1000)
    )
    res = await db.execute(stmt)
    complaints = res.scalars().all()

    features = []
    complaint_dicts_for_hotspots = []

    for c in complaints:
        if status_filter and c.status != status_filter:
            continue
        if category_filter and c.category != category_filter:
            continue

        latitude = c.latitude if is_staff else round(c.latitude, 3)
        longitude = c.longitude if is_staff else round(c.longitude, 3)
        c_dict = {
            "id": c.id,
            "tracking_id": c.tracking_id,
            "title": c.title,
            "category": c.category,
            "priority": c.priority,
            "status": c.status,
            "latitude": latitude,
            "longitude": longitude,
            "ward_name": c.ward.name if c.ward else "General",
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        if is_staff:
            c_dict["is_sla_breached"] = c.is_sla_breached
            c_dict["escalation_level"] = c.escalation_level
        complaint_dicts_for_hotspots.append(c_dict)

        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [longitude, latitude],
            },
            "properties": {
                "id": c.id,
                "tracking_id": c.tracking_id,
                "title": c.title,
                "category": c.category,
                "priority": c.priority,
                "status": c.status,
                "ward_name": c.ward.name if c.ward else None,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            },
        })
        if is_staff:
            features[-1]["properties"]["is_sla_breached"] = c.is_sla_breached
            features[-1]["properties"]["escalation_level"] = c.escalation_level
            features[-1]["properties"]["address"] = c.address

    complaints_geojson = {
        "type": "FeatureCollection",
        "features": features,
    }

    # 2. Ward Choropleth GeoJSON
    wards_geojson_path = Path("data/geojson/dehradun_wards.geojson")
    wards_geojson = {"type": "FeatureCollection", "features": []}

    if wards_geojson_path.exists():
        try:
            with open(wards_geojson_path, "r", encoding="utf-8") as f:
                wards_data = json.load(f)

            # Compute counts per ward name
            ward_counts: dict[str, dict[str, int]] = {}
            for c in complaints:
                w_name = c.ward.name if c.ward else None
                if w_name:
                    if w_name not in ward_counts:
                        ward_counts[w_name] = {"total": 0, "breached": 0}
                    ward_counts[w_name]["total"] += 1
                    if c.is_sla_breached:
                        ward_counts[w_name]["breached"] += 1

            for feat in wards_data.get("features", []):
                w_name = feat.get("properties", {}).get("name", "")
                stats = ward_counts.get(w_name, {"total": 0, "breached": 0})
                feat["properties"]["complaints_count"] = stats["total"]
                feat["properties"]["breach_count"] = stats["breached"]

                # Color severity calculation
                if stats["breached"] >= 3 or stats["total"] >= 20:
                    feat["properties"]["severity"] = "high"
                elif stats["total"] >= 8:
                    feat["properties"]["severity"] = "medium"
                else:
                    feat["properties"]["severity"] = "low"

            wards_geojson = wards_data
        except Exception:
            pass

    # 3. Detect Hotspots using M5 HotspotDetector
    # Filter only unresolved/active complaints for active hotspot clustering
    active_complaints = [
        c for c in complaint_dicts_for_hotspots
        if c["status"] not in (ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED)
    ]

    detector = HotspotDetector(eps_meters=350.0, min_samples=3)
    raw_hotspots = detector.detect_hotspots(active_complaints)

    hotspot_features = []
    for h in raw_hotspots:
        hotspot_features.append({
            "type": "Feature",
            "geometry": h["polygon_geojson"],
            "properties": {
                "hotspot_id": h["hotspot_id"],
                "severity_score": h["severity_score"],
                "complaints_count": h["complaints_count"],
                "dominant_category": h["dominant_category"],
                "ward_name": h["ward_name"],
                "center": h["center"],
            },
        })

    hotspots_geojson = {
        "type": "FeatureCollection",
        "features": hotspot_features,
    }

    return {
        "complaints": complaints_geojson,
        "wards": wards_geojson,
        "hotspots": hotspots_geojson,
    }


@router.get("/daily-brief")
async def get_daily_brief(
    db: DbSession,
    admin: RequireAdmin,
) -> dict[str, Any]:
    """E9 AI Daily Brief: Automated narrative intelligence summary of city operations."""
    # Count open, critical, breached
    now = datetime.now(timezone.utc)
    tenant_result = await db.execute(
        select(Tenant).where(Tenant.id == admin.tenant_id)
    )
    tenant = tenant_result.scalar_one_or_none()
    city_name = tenant.name if tenant else "Municipal Corporation"

    total_open_res = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == admin.tenant_id,
            Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED, ComplaintStatus.REJECTED])
        )
    )
    total_open = total_open_res.scalar() or 0

    critical_res = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == admin.tenant_id,
            Complaint.priority == Priority.CRITICAL,
            Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
        )
    )
    critical_count = critical_res.scalar() or 0

    breached_res = await db.execute(
        select(func.count(Complaint.id)).where(
            Complaint.tenant_id == admin.tenant_id,
            Complaint.is_sla_breached == True,  # noqa: E712
            Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
        )
    )
    breached_open = breached_res.scalar() or 0

    # Top category today
    top_cat_res = await db.execute(
        select(Complaint.category, func.count(Complaint.id))
        .where(
            Complaint.tenant_id == admin.tenant_id,
            Complaint.created_at >= now.replace(hour=0, minute=0, second=0, microsecond=0),
            Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
        )
        .group_by(Complaint.category)
        .order_by(func.count(Complaint.id).desc())
        .limit(1)
    )
    top_cat_row = top_cat_res.first()
    top_category = top_cat_row[0].replace("_", " ").title() if top_cat_row else "No active reports"

    summary_text = (
        f"Operational Overview for {city_name}: {total_open} grievances currently active. "
        f"{critical_count} critical safety hazards flagged by ML triage require immediate intervention. "
        f"{breached_open} complaints have crossed standard SLA thresholds. Primary citizen grievance cluster is currently "
        f"focused on '{top_category}'."
    )

    action_items = [
        f"Dispatch emergency response teams to resolve {critical_count} critical safety hazards.",
        f"Escalate {breached_open} overdue tickets to respective Zonal Commissioners.",
        "Review ward-level trends and prioritize high-risk areas.",
    ]

    return {
        "generated_at": now.isoformat(),
        "city": city_name,
        "summary": summary_text,
        "open_tickets": total_open,
        "critical_tickets": critical_count,
        "breached_tickets": breached_open,
        "primary_concern": top_category,
        "action_items": action_items,
    }


@router.get("/sla-breaches")
async def get_sla_breaches(
    db: DbSession,
    admin: RequireAdmin,
) -> list[dict[str, Any]]:
    """List complaints currently breaching or at imminent risk of SLA breach."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(Complaint)
        .options(selectinload(Complaint.ward), selectinload(Complaint.department), selectinload(Complaint.assignee))
        .where(
            Complaint.tenant_id == admin.tenant_id,
            Complaint.is_sla_breached == True,  # noqa: E712
            Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED, ComplaintStatus.REJECTED]),
        )
        .order_by(Complaint.sla_deadline.asc())
        .limit(50)
    )
    res = await db.execute(stmt)
    breaches = res.scalars().all()

    output = []
    for b in breaches:
        hours_overdue = 0.0
        if b.sla_deadline:
            # handle timezone awareness
            deadline = b.sla_deadline if b.sla_deadline.tzinfo else b.sla_deadline.replace(tzinfo=timezone.utc)
            delta = now - deadline
            hours_overdue = round(max(0.0, delta.total_seconds() / 3600.0), 1)

        output.append({
            "id": b.id,
            "tracking_id": b.tracking_id,
            "title": b.title,
            "category": b.category,
            "priority": b.priority,
            "status": b.status,
            "escalation_level": b.escalation_level or "L1",
            "hours_overdue": hours_overdue,
            "ward_name": b.ward.name if b.ward else "General",
            "department_name": b.department.name if b.department else "Unassigned",
            "assignee_name": b.assignee.full_name if b.assignee else "Unassigned",
            "sla_deadline": b.sla_deadline.isoformat() if b.sla_deadline else None,
        })

    return output


@router.get("/reports/csv")
async def export_csv_report(
    db: DbSession,
    admin: RequireAdmin,
) -> Response:
    """Download all complaint records as CSV (F9)."""
    service = ReportService(db, tenant_id=admin.tenant_id)
    csv_text = await service.generate_csv()
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=civicai_complaints.csv"},
    )


@router.get("/reports/html")
async def preview_html_report(
    db: DbSession,
    admin: RequireAdmin,
) -> HTMLResponse:
    """Preview executive monthly intelligence summary in HTML (F9)."""
    service = ReportService(db, tenant_id=admin.tenant_id)
    html_text = await service.generate_html()
    return HTMLResponse(content=html_text)


@router.get("/reports/pdf")
async def export_pdf_report(
    db: DbSession,
    admin: RequireAdmin,
) -> Response:
    """Download executive monthly PDF report generated via ReportLab (F9)."""
    service = ReportService(db, tenant_id=admin.tenant_id)
    pdf_bytes = await service.generate_pdf()
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=civicai_monthly_report.pdf"},
    )

