"""CivicAI ORM models.

Import all models here so that Alembic and SQLAlchemy can discover them
via Base.metadata.
"""

from app.models.ai_prediction import AICorrection, AIPrediction
from app.models.assignment import Assignment
from app.models.audit import APIKey, AuditLog
from app.models.complaint import (
    Complaint,
    ComplaintEvent,
    ComplaintLink,
    ComplaintMedia,
    Upvote,
)
from app.models.department import Department, SLARule
from app.models.enums import (
    ComplaintCategory,
    ComplaintStatus,
    EscalationLevel,
    NotificationType,
    Priority,
    UserRole,
)
from app.models.feedback import Feedback, Notification
from app.models.tenant import Tenant
from app.models.user import User
from app.models.ward import Ward

__all__ = [
    "AICorrection",
    "AIPrediction",
    "APIKey",
    "Assignment",
    "AuditLog",
    "Complaint",
    "ComplaintCategory",
    "ComplaintEvent",
    "ComplaintLink",
    "ComplaintMedia",
    "ComplaintStatus",
    "Department",
    "EscalationLevel",
    "Feedback",
    "Notification",
    "NotificationType",
    "Priority",
    "SLARule",
    "Tenant",
    "Upvote",
    "User",
    "UserRole",
    "Ward",
]
