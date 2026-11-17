"""Ward model with GeoJSON boundary storage."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Ward(Base):
    """Administrative ward with geographic boundary."""

    __tablename__ = "wards"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    geometry: Mapped[str | None] = mapped_column(Text)  # GeoJSON geometry as text
    population: Mapped[int | None] = mapped_column()
    area_sqkm: Mapped[float | None] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    tenant: Mapped["Tenant"] = relationship(back_populates="wards")
    assigned_officers: Mapped[list["User"]] = relationship(back_populates="ward")
    complaints: Mapped[list["Complaint"]] = relationship(back_populates="ward")
