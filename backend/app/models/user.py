"""User model with role-based access control."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import UserRole


class User(Base):
    """Application user with RBAC."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    supabase_auth_id: Mapped[str | None] = mapped_column(
        String(36), unique=True, index=True
    )
    phone: Mapped[str | None] = mapped_column(String(20))
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        String(20), default=UserRole.CITIZEN, nullable=False
    )
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id"))
    ward_id: Mapped[int | None] = mapped_column(ForeignKey("wards.id"))
    is_active: Mapped[bool] = mapped_column(default=True)
    civic_points: Mapped[int] = mapped_column(default=0)
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    preferred_language: Mapped[str] = mapped_column(String(5), default="en")
    refresh_token_hash: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    tenant: Mapped["Tenant"] = relationship(back_populates="users")
    department: Mapped["Department | None"] = relationship(back_populates="officers")
    ward: Mapped["Ward | None"] = relationship(back_populates="assigned_officers")
    complaints: Mapped[list["Complaint"]] = relationship(
        back_populates="citizen", foreign_keys="Complaint.citizen_id"
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="assignee", foreign_keys="Assignment.assignee_id"
    )
    feedback_given: Mapped[list["Feedback"]] = relationship(back_populates="user")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="user")
