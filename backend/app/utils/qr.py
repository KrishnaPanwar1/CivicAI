"""QR code generator for complaint tracking IDs."""

from __future__ import annotations

import io
from pathlib import Path

import qrcode
from qrcode.constants import ERROR_CORRECT_M


def generate_qr_code(
    data: str,
    save_path: str | Path | None = None,
    box_size: int = 10,
    border: int = 2,
) -> bytes:
    """Generate a QR code image for the given data.

    Args:
        data: The text to encode (e.g., a tracking ID or URL).
        save_path: Optional path to save the PNG file.
        box_size: Size of each QR module in pixels.
        border: Border width in modules.

    Returns:
        PNG image bytes.
    """
    qr = qrcode.QRCode(
        version=1,
        error_correction=ERROR_CORRECT_M,
        box_size=box_size,
        border=border,
    )
    qr.add_data(data)
    qr.make(fit=True)

    img = qr.make_image(fill_color="black", back_color="white")

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    png_bytes = buffer.getvalue()

    if save_path:
        Path(save_path).parent.mkdir(parents=True, exist_ok=True)
        with open(save_path, "wb") as f:
            f.write(png_bytes)

    return png_bytes
