"""Tests for deployment configuration normalization."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core import database
from app.core.config import Settings


@pytest.mark.parametrize(
    ("database_url", "expected_url"),
    [
        ("postgres://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
        ("postgresql://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
        ("postgresql+asyncpg://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
        (
            "postgresql://user:encoded%40pass@db.example/civicai?sslmode=require&application_name=civicai",
            "postgresql+asyncpg://user:encoded%40pass@db.example/civicai?application_name=civicai",
        ),
    ],
)
def test_postgres_urls_use_asyncpg(database_url: str, expected_url: str) -> None:
    settings = Settings(
        _env_file=None,
        database_url=database_url,
        secret_key="test-secret",
        app_env="test",
    )

    assert settings.database_url == expected_url


def test_production_rejects_sqlite_database() -> None:
    with pytest.raises(ValidationError, match="DATABASE_URL must use PostgreSQL"):
        Settings(
            _env_file=None,
            app_env="production",
            database_url="sqlite+aiosqlite:///./civicai.db",
            secret_key="a-production-secret-that-is-long-enough",
        )


def test_production_rejects_default_secret() -> None:
    with pytest.raises(ValidationError, match="unique SECRET_KEY"):
        Settings(
            _env_file=None,
            app_env="production",
            database_url="postgresql://user:pass@db.example/civicai",
            secret_key="CHANGE-ME-TO-A-RANDOM-64-CHAR-STRING",
        )


def test_cors_hosts_are_normalized_to_https_origins() -> None:
    settings = Settings(
        _env_file=None,
        cors_origins="civicai.example.com,https://localhost:5173/",
        secret_key="test-secret",
        app_env="test",
    )

    assert settings.cors_origin_list == [
        "https://civicai.example.com",
        "https://localhost:5173",
    ]


@pytest.mark.parametrize(
    ("root_cert_path", "expected_kwargs"),
    [
        (None, {}),
        ("/etc/secrets/supabase-root.crt", {"cafile": "/etc/secrets/supabase-root.crt"}),
    ],
)
def test_postgres_ssl_context_uses_optional_root_certificate(
    monkeypatch: pytest.MonkeyPatch,
    root_cert_path: str | None,
    expected_kwargs: dict[str, str],
) -> None:
    import ssl

    context = object()
    captured_kwargs: dict[str, str] = {}

    def create_default_context(**kwargs: str) -> object:
        captured_kwargs.update(kwargs)
        return context

    monkeypatch.setattr(ssl, "create_default_context", create_default_context)

    assert database._create_postgres_ssl_context(root_cert_path) is context
    assert captured_kwargs == expected_kwargs
