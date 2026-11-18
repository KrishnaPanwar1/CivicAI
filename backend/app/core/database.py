"""Database engine, session factory, and declarative base.

Supports both SQLite (dev) and PostgreSQL (prod) via the DATABASE_URL
setting. SQLite gets PRAGMA tweaks for proper FK enforcement and WAL mode.
The engine is created lazily on first use to allow test configuration to
override settings before initialization.
"""

from __future__ import annotations

import ssl
from typing import AsyncGenerator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base class for all ORM models."""
    pass


_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def _create_postgres_ssl_context(root_cert_path: str | None) -> ssl.SSLContext:
    if root_cert_path:
        return ssl.create_default_context(cafile=root_cert_path)
    return ssl.create_default_context()


def get_engine() -> AsyncEngine:
    """Get or create the async engine (lazy singleton)."""
    global _engine
    if _engine is None:
        settings = get_settings()
        url = settings.database_url

        connect_args = {}
        engine_kwargs = {"pool_pre_ping": True}

        if settings.is_sqlite:
            connect_args["check_same_thread"] = False
        else:
            connect_args.update({
                "ssl": _create_postgres_ssl_context(settings.database_ssl_root_cert),
                "timeout": 10,
                "command_timeout": 30,
            })
            engine_kwargs.update({
                "pool_size": 5,
                "max_overflow": 5,
                "pool_timeout": 10,
                "pool_recycle": 1800,
            })

        _engine = create_async_engine(
            url,
            echo=settings.debug,
            connect_args=connect_args,
            **engine_kwargs,
        )

        # SQLite-specific: enable foreign keys and WAL mode
        if settings.is_sqlite and "memory" not in url:
            @event.listens_for(_engine.sync_engine, "connect")
            def _set_sqlite_pragmas(dbapi_conn, _connection_record):
                cursor = dbapi_conn.cursor()
                cursor.execute("PRAGMA foreign_keys=ON")
                cursor.execute("PRAGMA journal_mode=WAL")
                cursor.close()

    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    """Get or create the session factory (lazy singleton)."""
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _session_factory


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency that yields a database session.

    Usage:
        @router.get("/items")
        async def get_items(db: AsyncSession = Depends(get_db)):
            ...
    """
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def reset_engine() -> None:
    """Reset engine and session factory (used in tests)."""
    global _engine, _session_factory
    _engine = None
    _session_factory = None
