"""AI Triage endpoint: real-time classification, routing, and explainability chips."""

from __future__ import annotations

import os
from typing import Any

from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel, Field

from app.api.dependencies import DbSession
from app.core.config import get_settings
from ml.pipeline import MLPipeline

router = APIRouter(prefix="/triage", tags=["ai-triage"])


class TriagePreviewRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    file_path: str | None = None
    latitude: float | None = None
    longitude: float | None = None


@router.post("/preview")
async def preview_triage(
    body: TriagePreviewRequest,
    db: DbSession,
) -> dict[str, Any]:
    """Execute fast (< 3 sec) AI multimodal triage and return animated chip data."""
    pipeline = MLPipeline()
    image_bytes = None

    if body.file_path:
        settings = get_settings()
        clean_name = body.file_path.replace("/uploads/", "")
        disk_path = settings.upload_path / clean_name
        if disk_path.exists():
            with open(disk_path, "rb") as f:
                image_bytes = f.read()

    result = pipeline.triage_complaint(
        title=body.title,
        description=body.description or "",
        image_bytes=image_bytes,
        latitude=body.latitude,
        longitude=body.longitude,
    )
    return result
