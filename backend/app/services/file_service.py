"""File upload, validation, EXIF extraction, and image processing service."""

from __future__ import annotations

import io
import os
import uuid
from pathlib import Path
from typing import Any

import filetype
from PIL import Image, ImageOps
from PIL.ExifTags import GPSTAGS, TAGS

from app.core.config import get_settings


def _get_decimal_from_dms(dms: Any, ref: str) -> float | None:
    """Convert degrees, minutes, seconds tuple or rational to decimal degrees."""
    if not dms or len(dms) < 3:
        return None
    try:
        def _to_float(v: Any) -> float:
            if hasattr(v, "numerator") and hasattr(v, "denominator"):
                return float(v.numerator) / float(v.denominator) if v.denominator != 0 else 0.0
            if isinstance(v, (tuple, list)) and len(v) == 2:
                return float(v[0]) / float(v[1]) if v[1] != 0 else 0.0
            return float(v)

        degrees = _to_float(dms[0])
        minutes = _to_float(dms[1])
        seconds = _to_float(dms[2])
        decimal = degrees + (minutes / 60.0) + (seconds / 3600.0)
        if ref in ["S", "W"]:
            decimal = -decimal
        return round(decimal, 6)
    except Exception:
        return None


def extract_exif_gps(image: Image.Image) -> tuple[float | None, float | None]:
    """Extract latitude and longitude from PIL Image EXIF tags, if present."""
    try:
        exif_raw = image.getexif()
        if not exif_raw:
            return None, None

        # GPSInfo is tag 34853 (0x8825)
        gps_ifd = exif_raw.get_ifd(0x8825)
        if not gps_ifd:
            return None, None

        gps_data = {}
        for tag_id, value in gps_ifd.items():
            tag_name = GPSTAGS.get(tag_id, tag_id)
            gps_data[tag_name] = value

        lat_dms = gps_data.get("GPSLatitude")
        lat_ref = gps_data.get("GPSLatitudeRef", "N")
        lon_dms = gps_data.get("GPSLongitude")
        lon_ref = gps_data.get("GPSLongitudeRef", "E")

        lat = _get_decimal_from_dms(lat_dms, lat_ref)
        lon = _get_decimal_from_dms(lon_dms, lon_ref)
        return lat, lon
    except Exception:
        return None, None


def compute_simple_phash(image: Image.Image) -> str:
    """Compute a 64-bit perceptual hash (pHash) representation as hex string."""
    try:
        # Resize to 8x8 grayscale
        resized = image.convert("L").resize((8, 8), Image.Resampling.LANCZOS)
        pixels = list(resized.getdata())
        avg = sum(pixels) / len(pixels) if pixels else 0
        bits = "".join("1" if pixel >= avg else "0" for pixel in pixels)
        # Convert 64 bits to 16 hex chars
        return f"{int(bits, 2):016x}"
    except Exception:
        return ""


class FileService:
    """Handles upload validation, orientation correction, EXIF stripping and storage."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def process_and_save_image(
        self,
        file_bytes: bytes,
        original_filename: str,
        media_type: str = "before",
    ) -> dict[str, Any]:
        """Validate, extract EXIF GPS, correct orientation, strip EXIF, and save image."""
        # 1. Size check
        if len(file_bytes) > self.settings.max_file_size_bytes:
            raise ValueError(
                f"File size exceeds limit of {self.settings.max_file_size_mb} MB"
            )

        # 2. Magic byte inspection
        kind = filetype.guess(file_bytes)
        if kind is None or kind.mime not in self.settings.allowed_image_type_list:
            raise ValueError(
                f"Invalid or unsupported image file format. Allowed: {self.settings.allowed_image_types}"
            )

        # 3. Open image with PIL
        try:
            image = Image.open(io.BytesIO(file_bytes))
        except Exception as e:
            raise ValueError(f"Failed to read image data: {e}")

        # 4. Extract GPS coordinates before stripping
        exif_lat, exif_lon = extract_exif_gps(image)

        # 5. Fix orientation according to EXIF Orientation tag
        try:
            image = ImageOps.exif_transpose(image)
        except Exception:
            pass

        # 6. Compute pHash for duplicate detection
        phash = compute_simple_phash(image)

        # 7. Convert RGBA/P to RGB if saving as JPEG
        if image.mode in ("RGBA", "P"):
            rgb_image = Image.new("RGB", image.size, (255, 255, 255))
            if image.mode == "RGBA":
                rgb_image.paste(image, mask=image.split()[3])
            else:
                rgb_image.paste(image.convert("RGB"))
            image = rgb_image

        # 8. Save to upload directory without EXIF
        ext = kind.extension if kind else "jpg"
        unique_name = f"{uuid.uuid4().hex}.{ext}"
        target_dir = self.settings.upload_path
        target_path = target_dir / unique_name

        # Save clean stripped image
        image.save(target_path, quality=85, optimize=True)

        return {
            "file_name": original_filename,
            "stored_filename": unique_name,
            "file_path": f"/uploads/{unique_name}",
            "file_size": os.path.getsize(target_path),
            "mime_type": kind.mime,
            "media_type": media_type,
            "image_hash": phash,
            "exif_latitude": exif_lat,
            "exif_longitude": exif_lon,
            "width": image.width,
            "height": image.height,
        }
