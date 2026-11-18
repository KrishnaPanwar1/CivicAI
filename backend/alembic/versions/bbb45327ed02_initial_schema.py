"""initial_schema

Revision ID: bbb45327ed02
Revises:
Create Date: 2026-11-06 18:51:54.109679
"""

from __future__ import annotations

from typing import Sequence

import app.models  # noqa: F401
from alembic import op
from app.core.database import Base

# revision identifiers
revision: str = 'bbb45327ed02'
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade database schema."""
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    """Prevent destructive rollback of application tables and records."""
    raise RuntimeError("The initial schema migration is intentionally irreversible")
