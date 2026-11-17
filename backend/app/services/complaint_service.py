"""Complaint business logic: creation, tracking ID, media linking, timeline, and retrieval."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.complaint import Complaint, ComplaintEvent, ComplaintMedia, Upvote
from app.models.department import Department
from app.models.enums import ComplaintStatus, Priority
from app.models.user import User
from app.models.ward import Ward
from app.services.geo_service import GeoService
from app.utils.qr import generate_qr_code
from app.utils.tracking_id import generate_tracking_id


class ComplaintService:
    """Manages complaint lifecycle, tracking IDs, assignment, and timeline events."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.geo_service = GeoService()

    async def _resolve_department_and_sla(
        self,
        tenant_id: int,
        category: str,
        priority: str,
    ) -> tuple[int | None, datetime]:
        """Find matching department for a category and compute SLA deadline."""
        city_cfg = self.geo_service.get_city_config()["city"]
        departments_cfg = city_cfg.get("departments", [])

        dept_slug = None
        for d in departments_cfg:
            if category in d.get("categories", []):
                dept_slug = d.get("slug")
                break

        dept_id = None
        if dept_slug:
            stmt = select(Department.id).where(
                Department.tenant_id == tenant_id,
                Department.slug == dept_slug,
            )
            res = await self.db.execute(stmt)
            dept_id = res.scalar_one_or_none()

        # If not found by slug, pick first active department or None
        if not dept_id:
            dept_res = await self.db.execute(
                select(Department.id).where(Department.tenant_id == tenant_id).limit(1)
            )
            dept_id = dept_res.scalar_one_or_none()

        # Resolution hours from SLA config
        sla_defaults = city_cfg.get("sla_defaults", {})
        pri_key = priority.lower()
        rule = sla_defaults.get(pri_key, {"resolution_hours": 72})
        hours = rule.get("resolution_hours", 72)
        deadline = datetime.now(timezone.utc) + timedelta(hours=hours)

        return dept_id, deadline

    async def _resolve_ward(self, tenant_id: int, lat: float, lon: float) -> int | None:
        """Find matching ward id by geographic coordinates."""
        detected = self.geo_service.find_ward(lat, lon)
        if detected and detected.get("code"):
            stmt = select(Ward.id).where(
                Ward.tenant_id == tenant_id,
                Ward.code == detected["code"],
            )
            res = await self.db.execute(stmt)
            return res.scalar_one_or_none()
        return None

    async def create_complaint(
        self,
        *,
        tenant_id: int = 1,
        title: str,
        description: str | None = None,
        category: str,
        latitude: float,
        longitude: float,
        address: str | None = None,
        citizen: User | None = None,
        is_anonymous: bool = False,
        source: str = "web",
        language: str = "en",
        media_items: list[dict[str, Any]] | None = None,
        ai_category_override: str | None = None,
        ai_priority_override: str | None = None,
    ) -> Complaint:
        """Create a new citizen complaint with tracking ID, QR code, and initial timeline."""
        tracking_id = generate_tracking_id()

        # Determine priority (default to Medium or override)
        priority = ai_priority_override or Priority.MEDIUM
        effective_category = ai_category_override or category

        # Resolve address if missing
        if not address:
            address = await self.geo_service.reverse_geocode(latitude, longitude)

        # Resolve department and SLA
        dept_id, sla_deadline = await self._resolve_department_and_sla(
            tenant_id, effective_category, priority
        )

        # Auto-detect ward
        ward_id = await self._resolve_ward(tenant_id, latitude, longitude)

        complaint = Complaint(
            tenant_id=tenant_id,
            tracking_id=tracking_id,
            citizen_id=citizen.id if citizen and not is_anonymous else None,
            is_anonymous=is_anonymous,
            title=title,
            description=description,
            category=effective_category,
            status=ComplaintStatus.SUBMITTED,
            priority=priority,
            priority_score=50,
            latitude=latitude,
            longitude=longitude,
            address=address,
            ward_id=ward_id,
            department_id=dept_id,
            sla_deadline=sla_deadline,
            source=source,
            language=language,
        )
        self.db.add(complaint)
        await self.db.flush()

        # Attach uploaded media files
        if media_items:
            for idx, item in enumerate(media_items):
                media = ComplaintMedia(
                    complaint_id=complaint.id,
                    file_path=item["file_path"],
                    file_name=item["file_name"],
                    file_size=item["file_size"],
                    mime_type=item["mime_type"],
                    media_type=item.get("media_type", "before"),
                    image_hash=item.get("image_hash"),
                    order=idx,
                )
                self.db.add(media)

        # Record timeline event: Submitted
        actor_name = "Anonymous Citizen" if is_anonymous else (citizen.full_name if citizen else "Citizen")
        event = ComplaintEvent(
            complaint_id=complaint.id,
            event_type="status_change",
            old_value=None,
            new_value=ComplaintStatus.SUBMITTED,
            description="Complaint registered successfully.",
            actor_id=citizen.id if citizen and not is_anonymous else None,
            actor_name=actor_name,
            is_public=True,
        )
        self.db.add(event)

        # Award civic points if registered citizen
        if citizen and not is_anonymous:
            citizen.civic_points = (citizen.civic_points or 0) + 10

        await self.db.flush()
        await self.db.refresh(complaint)
        return complaint

    async def get_by_tracking_id(self, tracking_id: str) -> Complaint | None:
        """Fetch full complaint detail by its unique tracking ID."""
        stmt = (
            select(Complaint)
            .where(Complaint.tracking_id == tracking_id.strip().upper())
            .options(
                selectinload(Complaint.media),
                selectinload(Complaint.events),
                selectinload(Complaint.ai_predictions),
                selectinload(Complaint.ward),
                selectinload(Complaint.department),
                selectinload(Complaint.citizen),
                selectinload(Complaint.assignee),
            )
        )
        res = await self.db.execute(stmt)
        return res.scalar_one_or_none()

    async def get_by_id(self, complaint_id: int) -> Complaint | None:
        """Fetch full complaint detail by primary key ID."""
        stmt = (
            select(Complaint)
            .where(Complaint.id == complaint_id)
            .options(
                selectinload(Complaint.media),
                selectinload(Complaint.events),
                selectinload(Complaint.ai_predictions),
                selectinload(Complaint.ward),
                selectinload(Complaint.department),
                selectinload(Complaint.citizen),
                selectinload(Complaint.assignee),
            )
        )
        res = await self.db.execute(stmt)
        return res.scalar_one_or_none()

    async def list_complaints(
        self,
        tenant_id: int = 1,
        page: int = 1,
        page_size: int = 20,
        status: str | None = None,
        category: str | None = None,
        priority: str | None = None,
        ward_id: int | None = None,
        department_id: int | None = None,
        citizen_id: int | None = None,
        assigned_to_id: int | None = None,
        search: str | None = None,
    ) -> dict[str, Any]:
        """Paginated search & list for complaints with filters."""
        stmt = select(Complaint).where(Complaint.tenant_id == tenant_id)

        if status:
            stmt = stmt.where(Complaint.status == status)
        if category:
            stmt = stmt.where(Complaint.category == category)
        if priority:
            stmt = stmt.where(Complaint.priority == priority)
        if ward_id:
            stmt = stmt.where(Complaint.ward_id == ward_id)
        if department_id:
            stmt = stmt.where(Complaint.department_id == department_id)
        if citizen_id:
            stmt = stmt.where(Complaint.citizen_id == citizen_id)
        if assigned_to_id:
            stmt = stmt.where(Complaint.assigned_to_id == assigned_to_id)
        if search:
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                Complaint.title.ilike(pattern)
                | Complaint.tracking_id.ilike(pattern)
                | Complaint.address.ilike(pattern)
            )

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await self.db.execute(count_stmt)).scalar() or 0
        total_pages = math.ceil(total / page_size) if total else 0

        # Query items with pagination
        stmt = (
            stmt.order_by(desc(Complaint.created_at))
            .offset((page - 1) * page_size)
            .limit(page_size)
            .options(selectinload(Complaint.media))
        )
        res = await self.db.execute(stmt)
        items = res.scalars().all()

        return {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        }

    async def add_upvote(
        self,
        complaint_id: int,
        user_id: int | None = None,
        session_id: str | None = None,
    ) -> int:
        """Citizen adds 'Me too' upvote, incrementing affected count."""
        complaint = await self.db.get(Complaint, complaint_id)
        if not complaint:
            raise ValueError("Complaint not found")

        # Check existing upvote
        stmt = select(Upvote).where(Upvote.complaint_id == complaint_id)
        if user_id:
            stmt = stmt.where(Upvote.user_id == user_id)
        elif session_id:
            stmt = stmt.where(Upvote.session_id == session_id)
        else:
            raise ValueError("user_id or session_id required")

        existing = (await self.db.execute(stmt)).scalar_one_or_none()
        if existing:
            return complaint.affected_count

        upvote = Upvote(
            complaint_id=complaint_id,
            user_id=user_id,
            session_id=session_id,
        )
        self.db.add(upvote)
        complaint.affected_count = (complaint.affected_count or 1) + 1
        await self.db.flush()
        return complaint.affected_count
