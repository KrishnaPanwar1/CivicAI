"""Tenant model for multi-city white-label support."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Tenant(Base):
    """A city/municipality tenant for multi-tenant support."""

    __tablename__ = "tenants"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    logo_url: Mapped[str | None] = mapped_column(String(500))
    config: Mapped[dict | None] = mapped_column(JSON)  # branding colors, etc.
    city_boundary: Mapped[str | None] = mapped_column(Text)  # GeoJSON geometry
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    users: Mapped[list["User"]] = relationship(back_populates="tenant")
    departments: Mapped[list["Department"]] = relationship(back_populates="tenant")
    wards: Mapped[list["Ward"]] = relationship(back_populates="tenant")
    complaints: Mapped[list["Complaint"]] = relationship(back_populates="tenant")
