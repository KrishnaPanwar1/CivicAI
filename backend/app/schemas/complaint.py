"""Complaint schemas for create, update, list, and detail responses."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MediaUploadItem(BaseModel):
    """Uploaded media item reference."""

    file_path: str
    file_name: str
    file_size: int
    mime_type: str
    media_type: str = "before"
    image_hash: str | None = None


class ComplaintCreate(BaseModel):
    """Create a new complaint."""

    title: str = Field(min_length=5, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: str = Field(max_length=50)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    address: str | None = Field(default=None, max_length=500)
    is_anonymous: bool = False
    language: str = Field(default="en", max_length=5)
    source: str = Field(default="web", max_length=20)
    media_items: list[MediaUploadItem] = Field(default_factory=list)

    # AI override (citizen can accept or change AI suggestion)
    ai_category_override: str | None = None
    ai_priority_override: str | None = None


class ComplaintUpdate(BaseModel):
    """Update a complaint (officer/admin)."""

    title: str | None = Field(default=None, min_length=5, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=50)
    status: str | None = Field(default=None, max_length=20)
    priority: str | None = Field(default=None, max_length=20)
    department_id: int | None = None
    assigned_to_id: int | None = None
    reassignment_reason: str | None = None  # required for reassignment


class ComplaintResponse(BaseModel):
    """Complaint list item response."""

    id: int
    tracking_id: str
    title: str
    category: str
    status: str
    priority: str
    priority_score: int
    latitude: float
    longitude: float
    address: str | None = None
    ward_id: int | None = None
    department_id: int | None = None
    is_anonymous: bool = False
    is_sla_breached: bool = False
    affected_count: int = 1
    ai_confidence: float | None = None
    needs_human_review: bool = False
    thumbnail_url: str | None = None
    created_at: datetime
    sla_deadline: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class MediaResponse(BaseModel):
    """Complaint media (image) response."""

    id: int
    file_path: str
    file_name: str
    mime_type: str
    media_type: str  # before, after, evidence
    order: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TimelineEventResponse(BaseModel):
    """Timeline event in complaint detail."""

    id: int
    event_type: str
    old_value: str | None = None
    new_value: str | None = None
    description: str | None = None
    actor_name: str | None = None
    is_public: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AIPredictionResponse(BaseModel):
    """AI prediction shown in complaint detail."""

    model_name: str
    prediction_type: str
    predicted_value: str
    confidence: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ComplaintDetailResponse(ComplaintResponse):
    """Full complaint detail with media, timeline, and AI predictions."""

    description: str | None = None
    citizen_id: int | None = None
    citizen_name: str | None = None
    assigned_to_name: str | None = None
    department_name: str | None = None
    ward_name: str | None = None
    ai_category: str | None = None
    ai_priority: str | None = None
    ai_priority_reasons: list[str] | None = None
    escalation_level: str | None = None
    citizen_rating: int | None = None
    citizen_feedback: str | None = None
    parent_complaint_id: int | None = None
    duplicate_score: float | None = None
    resolved_at: datetime | None = None
    closed_at: datetime | None = None
    updated_at: datetime | None = None

    media: list[MediaResponse] = []
    events: list[TimelineEventResponse] = []
    ai_predictions: list[AIPredictionResponse] = []

    model_config = ConfigDict(from_attributes=True)


class ComplaintListResponse(BaseModel):
    """Paginated complaint list response."""

    items: list[ComplaintResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
