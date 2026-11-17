"""Tracking ID generator for complaints.

Format: CVC-YYYY-XXXXXX where X is 6 hex chars from a UUID4.
Example: CVC-2026-4F7A2B
"""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4


def generate_tracking_id(prefix: str = "CVC") -> str:
    """Generate a unique, human-readable tracking ID.

    Args:
        prefix: The prefix for the tracking ID (default: CVC).

    Returns:
        A tracking ID like CVC-2026-4F7A2B.
    """
    year = datetime.now(timezone.utc).year
    hex_part = uuid4().hex[:6].upper()
    return f"{prefix}-{year}-{hex_part}"
