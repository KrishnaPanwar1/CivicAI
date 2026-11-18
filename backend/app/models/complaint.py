"""Complaint model and related entities (media, events, links, upvotes)."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import ComplaintCategory, ComplaintStatus, EscalationLevel, Priority


class Complaint(Base):
    """A citizen-reported public grievance."""

    __tablename__ = "complaints"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True)
    tracking_id: Mapped[str] = mapped_column(
        String(20), unique=True, nullable=False, index=True
    )
    citizen_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    is_anonymous: Mapped[bool] = mapped_column(default=False)

    # Content
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    status: Mapped[ComplaintStatus] = mapped_column(
        String(20), default=ComplaintStatus.SUBMITTED, nullable=False, index=True
    )
    priority: Mapped[str] = mapped_column(
        String(20), default=Priority.MEDIUM, nullable=False, index=True
    )
    priority_score: Mapped[int] = mapped_column(Integer, default=50)

    # Location
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    address: Mapped[str | None] = mapped_column(String(500))
    ward_id: Mapped[int | None] = mapped_column(ForeignKey("wards.id"), index=True)

    # Assignment
    department_id: Mapped[int | None] = mapped_column(
        ForeignKey("departments.id"), index=True
    )
    assigned_to_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    # SLA
    sla_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    escalation_level: Mapped[str | None] = mapped_column(String(5))
    is_sla_breached: Mapped[bool] = mapped_column(default=False)

    # AI
    ai_category: Mapped[str | None] = mapped_column(String(50))
    ai_confidence: Mapped[float | None] = mapped_column(Float)
    ai_priority: Mapped[str | None] = mapped_column(String(20))
    ai_priority_reasons: Mapped[str | None] = mapped_column(Text)  # JSON list of reason strings
    needs_human_review: Mapped[bool] = mapped_column(default=False)

    # Duplicate detection
    parent_complaint_id: Mapped[int | None] = mapped_column(ForeignKey("complaints.id"))
    affected_count: Mapped[int] = mapped_column(Integer, default=1)
    duplicate_score: Mapped[float | None] = mapped_column(Float)

    # Citizen verification
    citizen_rating: Mapped[int | None] = mapped_column()  # 1-5
    citizen_feedback: Mapped[str | None] = mapped_column(Text)

    # Metadata
    source: Mapped[str] = mapped_column(String(20), default="web")  # web, pwa, api
    language: Mapped[str] = mapped_column(String(5), default="en")
    is_synthetic: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Relationships
    tenant: Mapped["Tenant"] = relationship(back_populates="complaints")
    citizen: Mapped["User | None"] = relationship(
        back_populates="complaints", foreign_keys=[citizen_id]
    )
    ward: Mapped["Ward | None"] = relationship(back_populates="complaints")
    department: Mapped["Department | None"] = relationship(back_populates="complaints")
    assignee: Mapped["User | None"] = relationship(foreign_keys=[assigned_to_id])
    parent_complaint: Mapped["Complaint | None"] = relationship(
        remote_side=[id], foreign_keys=[parent_complaint_id]
    )
    media: Mapped[list["ComplaintMedia"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan"
    )
    events: Mapped[list["ComplaintEvent"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan",
        order_by="ComplaintEvent.created_at",
    )
    links: Mapped[list["ComplaintLink"]] = relationship(
        back_populates="parent",
        foreign_keys="ComplaintLink.parent_id",
        cascade="all, delete-orphan",
    )
    upvotes: Mapped[list["Upvote"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan"
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan"
    )
    ai_predictions: Mapped[list["AIPrediction"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan"
    )
    feedback: Mapped[list["Feedback"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan"
    )


class ComplaintMedia(Base):
    """Images/files attached to a complaint."""

    __tablename__ = "complaint_media"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    complaint_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(50), nullable=False)
    media_type: Mapped[str] = mapped_column(
        String(20), default="before"  # before, after, evidence
    )
    image_hash: Mapped[str | None] = mapped_column(String(64))  # pHash hex
    order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    complaint: Mapped["Complaint"] = relationship(back_populates="media")


class ComplaintEvent(Base):
    """Timeline event for a complaint (status changes, notes, etc.)."""

    __tablename__ = "complaint_events"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    complaint_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)  # status_change, note, assignment, escalation
    old_value: Mapped[str | None] = mapped_column(String(100))
    new_value: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    actor_name: Mapped[str | None] = mapped_column(String(100))
    is_public: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    complaint: Mapped["Complaint"] = relationship(back_populates="events")


class ComplaintLink(Base):
    """Link between duplicate/related complaints."""

    __tablename__ = "complaint_links"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    parent_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    child_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    link_type: Mapped[str] = mapped_column(
        String(20), default="duplicate"  # duplicate, related
    )
    similarity_score: Mapped[float | None] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    parent: Mapped["Complaint"] = relationship(
        back_populates="links", foreign_keys=[parent_id]
    )
    child: Mapped["Complaint"] = relationship(foreign_keys=[child_id])


class Upvote(Base):
    """'Me too' upvote on a complaint."""

    __tablename__ = "upvotes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    complaint_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    session_id: Mapped[str | None] = mapped_column(String(64))  # for anonymous upvotes
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    complaint: Mapped["Complaint"] = relationship(back_populates="upvotes")
