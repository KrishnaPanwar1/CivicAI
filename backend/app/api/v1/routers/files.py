"""File upload endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.services.file_service import FileService

router = APIRouter(prefix="/files", tags=["files"])


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
) -> dict:
    """Upload and process an image file.

    Extracts EXIF GPS, transposes orientation, strips EXIF metadata,
    and returns file info for complaint attachment.
    """
    file_service = FileService()
    contents = await file.read()

    try:
        res = await file_service.process_and_save_image(
            file_bytes=contents,
            original_filename=file.filename or "photo.jpg",
            media_type="before",
        )
        return res
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
