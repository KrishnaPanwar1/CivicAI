"""Complaint API router: filing, tracking, querying, and upvoting."""

from __future__ import annotations

from fastapi import APIRouter, Header, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.dependencies import DbSession, OptionalUser, RequireAuthenticated, RequireFieldWorker
from app.models.enums import UserRole
from app.models.tenant import Tenant
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintDetailResponse,
    ComplaintListResponse,
    ComplaintResponse,
)
from app.services.complaint_service import ComplaintService
from app.utils.qr import generate_qr_code

router = APIRouter(prefix="/complaints", tags=["complaints"])


class UpvoteRequest(BaseModel):
    session_id: str | None = None


class CitizenVerifyRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    feedback: str | None = None
    reopen: bool = False


@router.post("", response_model=ComplaintResponse, status_code=status.HTTP_201_CREATED)
async def create_complaint(
    body: ComplaintCreate,
    db: DbSession,
    user: OptionalUser = None,
) -> ComplaintResponse:
    """Submit a complaint with photos and coordinates.

    Supports logged-in citizens as well as anonymous reporting.
    """
    service = ComplaintService(db)
    media_dicts = [m.model_dump() for m in body.media_items]

    complaint = await service.create_complaint(
        tenant_id=user.tenant_id if user else 1,
        title=body.title,
        description=body.description,
        category=body.category,
        latitude=body.latitude,
        longitude=body.longitude,
        address=body.address,
        citizen=user,
        is_anonymous=body.is_anonymous or (user is None),
        source=body.source,
        language=body.language,
        media_items=media_dicts,
        ai_category_override=body.ai_category_override,
        ai_priority_override=body.ai_priority_override,
    )
    return ComplaintResponse.model_validate(complaint)


@router.get("", response_model=ComplaintListResponse)
async def list_complaints(
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    category: str | None = Query(default=None),
    priority: str | None = Query(default=None),
    ward_id: int | None = Query(default=None),
    department_id: int | None = Query(default=None),
    citizen_id: int | None = Query(default=None),
    assigned_to_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    user: OptionalUser = None,
) -> ComplaintListResponse:
    """List complaints with pagination and rich filters."""
    if user is None:
        if citizen_id is not None or assigned_to_id is not None:
            raise HTTPException(
                status_code=401,
                detail="Authentication is required for private complaint filters",
            )
        tenant_result = await db.execute(
            select(Tenant.id)
            .where(Tenant.is_active.is_(True))
            .order_by(Tenant.id)
            .limit(1)
        )
        tenant_id = tenant_result.scalar_one_or_none() or 0
    else:
        tenant_id = user.tenant_id
        if user.role == UserRole.CITIZEN:
            if citizen_id is not None and citizen_id != user.id:
                raise HTTPException(status_code=403, detail="You may only filter by your own profile")
            if assigned_to_id is not None:
                raise HTTPException(status_code=403, detail="Assigned-complaint filters are for staff")
        elif user.role == UserRole.FIELD_WORKER:
            assigned_to_id = user.id

    service = ComplaintService(db)
    res = await service.list_complaints(
        tenant_id=tenant_id,
        page=page,
        page_size=page_size,
        status=status,
        category=category,
        priority=priority,
        ward_id=ward_id,
        department_id=department_id,
        citizen_id=citizen_id,
        assigned_to_id=assigned_to_id,
        search=search,
    )
    items = []
    for item in res["items"]:
        response_item = ComplaintResponse.model_validate(item)
        if user is None or (
            user.role == UserRole.CITIZEN and item.citizen_id != user.id
        ):
            response_item = response_item.model_copy(
                update={
                    "latitude": round(response_item.latitude, 3),
                    "longitude": round(response_item.longitude, 3),
                    "address": None,
                }
            )
        items.append(response_item)

    return ComplaintListResponse(
        items=items,
        total=res["total"],
        page=res["page"],
        page_size=res["page_size"],
        total_pages=res["total_pages"],
    )


@router.get("/track/{tracking_id}", response_model=ComplaintDetailResponse)
async def track_complaint(tracking_id: str, db: DbSession) -> ComplaintDetailResponse:
    """Public tracking page for a complaint by tracking ID (e.g. CVC-2026-4F7A2B)."""
    service = ComplaintService(db)
    complaint = await service.get_by_tracking_id(tracking_id)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No complaint found with tracking ID {tracking_id}",
        )

    # Format detail response
    detail = ComplaintDetailResponse.model_validate(complaint)
    if complaint.ward:
        detail.ward_name = complaint.ward.name
    if complaint.department:
        detail.department_name = complaint.department.name
    if complaint.assignee:
        detail.assigned_to_name = complaint.assignee.full_name
    if complaint.citizen and not complaint.is_anonymous:
        detail.citizen_name = complaint.citizen.full_name
    detail.citizen_id = None
    detail.citizen_name = None
    detail.citizen_feedback = None
    detail.events = [event for event in detail.events if event.is_public]
    return detail


@router.get("/{complaint_id}", response_model=ComplaintDetailResponse)
async def get_complaint(
    complaint_id: int,
    db: DbSession,
    user: RequireFieldWorker,
) -> ComplaintDetailResponse:
    """Fetch complaint detail by ID for authorized staff."""
    service = ComplaintService(db)
    complaint = await service.get_by_id(complaint_id)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint #{complaint_id} not found",
        )
    if complaint.tenant_id != user.tenant_id or (
        user.role == UserRole.FIELD_WORKER and complaint.assigned_to_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Complaint not found")
    detail = ComplaintDetailResponse.model_validate(complaint)
    if complaint.ward:
        detail.ward_name = complaint.ward.name
    if complaint.department:
        detail.department_name = complaint.department.name
    if complaint.assignee:
        detail.assigned_to_name = complaint.assignee.full_name
    if complaint.citizen and not complaint.is_anonymous:
        detail.citizen_name = complaint.citizen.full_name
    return detail


@router.post("/{complaint_id}/upvote")
async def upvote_complaint(
    complaint_id: int,
    db: DbSession,
    body: UpvoteRequest | None = None,
    user: OptionalUser = None,
    x_session_id: str | None = Header(default=None),
) -> dict:
    """Register 'Me too' citizen upvote for a duplicate / nearby complaint."""
    service = ComplaintService(db)
    user_id = user.id if user else None
    session_id = (body.session_id if body else None) or x_session_id

    try:
        affected_count = await service.add_upvote(
            complaint_id=complaint_id,
            user_id=user_id,
            session_id=session_id or "anonymous-session",
        )
        return {
            "complaint_id": complaint_id,
            "affected_count": affected_count,
            "message": "Upvoted successfully",
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/{complaint_id}/qr")
async def get_complaint_qr(complaint_id: int, db: DbSession):
    """Generate and return a QR code PNG image for tracking the complaint."""
    service = ComplaintService(db)
    complaint = await service.get_by_id(complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    tracking_payload = f"https://civicai.city/track/{complaint.tracking_id}"
    qr_bytes = generate_qr_code(tracking_payload)
    return Response(content=qr_bytes, media_type="image/png")


@router.post("/{complaint_id}/verify", response_model=ComplaintDetailResponse)
async def verify_or_reopen_complaint(
    complaint_id: int,
    body: CitizenVerifyRequest,
    db: DbSession,
    user: RequireAuthenticated,
) -> ComplaintDetailResponse:
    """Citizen confirms resolution with 1-5 rating or reopens ticket if unsatisfied (F6 / E6)."""
    service = ComplaintService(db)
    complaint = await service.get_by_id(complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if (
        user.role != UserRole.CITIZEN
        or complaint.tenant_id != user.tenant_id
        or complaint.citizen_id != user.id
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the reporting citizen may verify this complaint")

    from app.models.feedback import Feedback
    from app.models.complaint import ComplaintEvent
    from app.models.enums import ComplaintStatus

    old_status = complaint.status

    if body.reopen:
        complaint.status = ComplaintStatus.REOPENED
        desc_text = f"Citizen rejected resolution and reopened complaint. Feedback: {body.feedback or 'Unsatisfied with work'}"
    else:
        complaint.status = ComplaintStatus.VERIFIED
        complaint.citizen_rating = body.rating
        complaint.citizen_feedback = body.feedback
        desc_text = f"Citizen verified closure with rating {body.rating}/5 stars."
        # Award civic points to citizen
        user.civic_points = (user.civic_points or 0) + 15

    # Record feedback
    feedback_rec = Feedback(
        complaint_id=complaint_id,
        user_id=user.id,
        rating=body.rating,
        comment=body.feedback,
        is_verified=not body.reopen,
    )
    db.add(feedback_rec)

    # Record timeline
    ev = ComplaintEvent(
        complaint_id=complaint_id,
        event_type="citizen_verification",
        old_value=old_status,
        new_value=complaint.status,
        description=desc_text,
        actor_id=user.id,
        actor_name=user.full_name,
        is_public=True,
    )
    db.add(ev)
    await db.flush()
    await db.refresh(complaint)

    detail = ComplaintDetailResponse.model_validate(complaint)
    if complaint.ward:
        detail.ward_name = complaint.ward.name
    if complaint.department:
        detail.department_name = complaint.department.name
    return detail
