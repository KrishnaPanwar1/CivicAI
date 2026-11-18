"""Add a Supabase Auth identity to application profiles.

Revision ID: a6c231d417b0
Revises: bbb45327ed02
"""

from __future__ import annotations

from typing import Sequence

import sqlalchemy as sa
from alembic import op

import app.models  # noqa: F401
from app.core.database import Base

revision: str = "a6c231d417b0"
down_revision: str | None = "bbb45327ed02"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add the optional Auth UUID without changing existing profiles or credentials."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    user_columns = {column["name"] for column in inspector.get_columns("users")}

    if "supabase_auth_id" not in user_columns:
        op.add_column(
            "users",
            sa.Column("supabase_auth_id", sa.String(length=36), nullable=True),
        )

    inspector = sa.inspect(bind)
    user_indexes = {index["name"] for index in inspector.get_indexes("users")}
    if "ix_users_supabase_auth_id" not in user_indexes:
        op.create_index(
            "ix_users_supabase_auth_id",
            "users",
            ["supabase_auth_id"],
            unique=True,
        )

    tenants = sa.table("tenants", sa.column("id", sa.Integer))
    if bind.execute(sa.select(tenants.c.id).limit(1)).first() is None:
        bind.execute(
            sa.text(
                "INSERT INTO tenants (name, slug, is_active) "
                "VALUES (:name, :slug, :is_active)"
            ),
            {
                "name": "Dehradun Municipal Corporation",
                "slug": "dehradun",
                "is_active": True,
            },
        )

    if bind.dialect.name == "postgresql":
        existing_tables = set(sa.inspect(bind).get_table_names())
        for table in Base.metadata.sorted_tables:
            if table.name in existing_tables:
                op.execute(
                    sa.text(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY')
                )
                op.execute(
                    sa.text(
                        f'REVOKE ALL ON TABLE "{table.name}" FROM anon, authenticated'
                    )
                )


def downgrade() -> None:
    """Keep the identity column and data intact when rolling back application code."""
