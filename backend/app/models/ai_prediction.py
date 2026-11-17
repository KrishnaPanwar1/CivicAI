"""AI prediction and correction tracking."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Float, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AIPrediction(Base):
    """Store every AI prediction for audit and retraining."""

    __tablename__ = "ai_predictions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    complaint_id: Mapped[int] = mapped_column(
        ForeignKey("complaints.id", ondelete="CASCADE"), index=True
    )
    model_name: Mapped[str] = mapped_column(String(50), nullable=False)
    model_version: Mapped[str] = mapped_column(String(20), nullable=False)
    prediction_type: Mapped[str] = mapped_column(
        String(30), nullable=False  # category, priority, duplicate, department
    )
    predicted_value: Mapped[str] = mapped_column(String(100), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    details: Mapped[str | None] = mapped_column(Text)  # JSON with top-k predictions, features, etc.
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    complaint: Mapped["Complaint"] = relationship(back_populates="ai_predictions")
    correction: Mapped["AICorrection | None"] = relationship(
        back_populates="prediction", uselist=False
    )


class AICorrection(Base):
    """Officer correction of an AI prediction (feedback loop)."""

    __tablename__ = "ai_corrections"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    prediction_id: Mapped[int] = mapped_column(
        ForeignKey("ai_predictions.id", ondelete="CASCADE"), unique=True
    )
    corrected_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    corrected_value: Mapped[str] = mapped_column(String(100), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    prediction: Mapped["AIPrediction"] = relationship(back_populates="correction")
    corrected_by: Mapped["User"] = relationship()
