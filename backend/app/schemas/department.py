"""Department and SLA rule schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class DepartmentCreate(BaseModel):
    """Create a department."""

    name: str = Field(min_length=2, max_length=100)
    slug: str = Field(min_length=2, max_length=50)
    description: str | None = Field(default=None, max_length=500)
    head_name: str | None = Field(default=None, max_length=100)
    head_email: str | None = Field(default=None, max_length=255)


class DepartmentResponse(BaseModel):
    """Department response."""

    id: int
    tenant_id: int
    name: str
    slug: str
    description: str | None = None
    head_name: str | None = None
    head_email: str | None = None
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DepartmentUpdate(BaseModel):
    """Update a department."""

    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    head_name: str | None = Field(default=None, max_length=100)
    head_email: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None


class SLARuleCreate(BaseModel):
    """Create an SLA rule."""

    department_id: int
    category: str = Field(max_length=50)
    priority: str = Field(max_length=20)
    resolution_hours: int = Field(ge=1)
    escalation_l1_hours: int = Field(ge=1)
    escalation_l2_hours: int = Field(ge=1)
    escalation_l3_hours: int = Field(ge=1)


class SLARuleResponse(BaseModel):
    """SLA rule response."""

    id: int
    tenant_id: int
    department_id: int
    category: str
    priority: str
    resolution_hours: int
    escalation_l1_hours: int
    escalation_l2_hours: int
    escalation_l3_hours: int
    is_active: bool = True

    model_config = ConfigDict(from_attributes=True)
