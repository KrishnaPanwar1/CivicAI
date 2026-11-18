"""CivicAI backend application settings.

Uses pydantic-settings to load from .env with sensible defaults.
All settings are typed and validated on startup.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

_REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
_DEFAULT_SECRET_KEY = "CHANGE-ME-TO-A-RANDOM-64-CHAR-STRING"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=_REPOSITORY_ROOT / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── App ──
    app_name: str = "CivicAI"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = True
    log_level: str = "INFO"

    # ── Database ──
    # Keep development startup aligned with scripts/seed.py regardless of the working directory.
    database_url: str = f"sqlite+aiosqlite:///{(_REPOSITORY_ROOT / 'civicai.db').as_posix()}"
    database_ssl_root_cert: str | None = None

    # ── Supabase Auth ──
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None

    # ── Auth / JWT ──
    secret_key: str = _DEFAULT_SECRET_KEY
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # ── File Uploads ──
    upload_dir: str = "./uploads"
    max_file_size_mb: int = 8
    allowed_image_types: str = "image/jpeg,image/png,image/webp"

    # ── CORS ──
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # ── Rate Limiting ──
    rate_limit_per_minute: int = 60

    # ── ML ──
    use_fallback_only: bool = False
    ml_weights_dir: str = "./ml/weights"
    clip_model: str = "MobileCLIP-S0"
    minilm_model: str = "paraphrase-multilingual-MiniLM-L12-v2"

    # ── Geocoding ──
    nominatim_user_agent: str = "civicai-dev"
    nominatim_rate_limit_ms: int = 1100

    # ── City Config ──
    city_config_path: str = "./config/city.json"

    # ── Email (optional) ──
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "noreply@civicai.city"

    # ── LLM (optional) ──
    llm_api_key: str | None = None
    llm_model: str = "gemini-2.0-flash"

    # ── Derived Properties ──

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_postgres_url(cls, value: str) -> str:
        """Normalize PostgreSQL URLs for asyncpg and remove libpq-only SSL options."""
        if not isinstance(value, str):
            return value
        url = value.strip()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+asyncpg://", 1)
        elif url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)

        parsed_url = make_url(url)
        if not parsed_url.drivername.startswith("postgresql"):
            return url

        query = dict(parsed_url.query)
        for key in tuple(query):
            if key.lower() == "sslmode":
                del query[key]

        return parsed_url.set(query=query).render_as_string(hide_password=False)

    @property
    def is_sqlite(self) -> bool:
        """Check if we're using SQLite."""
        return "sqlite" in self.database_url

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        """Fail fast rather than starting production with development-only defaults."""
        if self.app_env == "production":
            if self.is_sqlite:
                raise ValueError("DATABASE_URL must use PostgreSQL in production")
            if self.secret_key == _DEFAULT_SECRET_KEY or len(self.secret_key) < 32:
                raise ValueError("Set a unique SECRET_KEY of at least 32 characters in production")
            if not self.supabase_url or not self.supabase_publishable_key:
                raise ValueError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required in production")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse CORS origins into a list."""
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return [
            (origin if "://" in origin else f"https://{origin}").rstrip("/")
            for origin in origins
        ]

    @property
    def allowed_image_type_list(self) -> list[str]:
        """Parse allowed image types into a list."""
        return [t.strip() for t in self.allowed_image_types.split(",") if t.strip()]

    @property
    def max_file_size_bytes(self) -> int:
        """Max file size in bytes."""
        return self.max_file_size_mb * 1024 * 1024

    @property
    def upload_path(self) -> Path:
        """Resolved upload directory path."""
        p = Path(self.upload_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @field_validator("secret_key")
    @classmethod
    def warn_default_secret(cls, v: str) -> str:
        """Warn if the default secret key is in use."""
        if v == "CHANGE-ME-TO-A-RANDOM-64-CHAR-STRING":
            import warnings
            warnings.warn(
                "Using default SECRET_KEY — set a secure random key in .env!",
                UserWarning,
                stacklevel=2,
            )
        return v


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings (singleton)."""
    return Settings()
