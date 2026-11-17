"""Tests for deployment configuration normalization."""

from __future__ import annotations

import pytest

from app.core.config import Settings


@pytest.mark.parametrize(
    ("database_url", "expected_url"),
    [
        ("postgres://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
        ("postgresql://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
        ("postgresql+asyncpg://user:pass@db.example/civicai", "postgresql+asyncpg://user:pass@db.example/civicai"),
    ],
)
def test_postgres_urls_use_asyncpg(database_url: str, expected_url: str) -> None:
    settings = Settings(_env_file=None, database_url=database_url, secret_key="test-secret")

    assert settings.database_url == expected_url


def test_cors_hosts_are_normalized_to_https_origins() -> None:
    settings = Settings(
        _env_file=None,
        cors_origins="civicai.example.com,https://localhost:5173/",
        secret_key="test-secret",
    )

    assert settings.cors_origin_list == [
        "https://civicai.example.com",
        "https://localhost:5173",
    ]
