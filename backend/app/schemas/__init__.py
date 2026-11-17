"""CivicAI Pydantic schemas for API request/response validation."""

from app.schemas.auth import (
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.common import (
    ErrorResponse,
    MessageResponse,
    PaginatedResponse,
    PaginationParams,
)
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintDetailResponse,
    ComplaintListResponse,
    ComplaintResponse,
    ComplaintUpdate,
    MediaResponse,
    TimelineEventResponse,
)
from app.schemas.department import (
    DepartmentCreate,
    DepartmentResponse,
    DepartmentUpdate,
    SLARuleCreate,
    SLARuleResponse,
)
from app.schemas.user import UserCreate, UserResponse, UserUpdate

__all__ = [
    "ComplaintCreate",
    "ComplaintDetailResponse",
    "ComplaintListResponse",
    "ComplaintResponse",
    "ComplaintUpdate",
    "DepartmentCreate",
    "DepartmentResponse",
    "DepartmentUpdate",
    "ErrorResponse",
    "LoginRequest",
    "MediaResponse",
    "MessageResponse",
    "PaginatedResponse",
    "PaginationParams",
    "RefreshRequest",
    "RegisterRequest",
    "SLARuleCreate",
    "SLARuleResponse",
    "TokenResponse",
    "UserCreate",
    "UserResponse",
    "UserUpdate",
]
