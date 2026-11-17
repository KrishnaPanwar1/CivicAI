"""Shared enums used across models."""

from enum import StrEnum


class UserRole(StrEnum):
    CITIZEN = "citizen"
    FIELD_WORKER = "field_worker"
    OFFICER = "officer"
    ADMIN = "admin"


class ComplaintStatus(StrEnum):
    SUBMITTED = "submitted"
    AI_TRIAGED = "ai_triaged"
    ASSIGNED = "assigned"
    ACKNOWLEDGED = "acknowledged"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    VERIFIED = "verified"
    CLOSED = "closed"
    REOPENED = "reopened"
    REJECTED = "rejected"


class Priority(StrEnum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class ComplaintCategory(StrEnum):
    POTHOLE = "pothole_road_damage"
    GARBAGE_DUMP = "garbage_dump"
    OVERFLOWING_BIN = "overflowing_bin"
    BROKEN_STREETLIGHT = "broken_streetlight"
    WATER_LEAKAGE = "water_leakage"
    SEWER_OVERFLOW = "sewer_overflow"
    WATERLOGGING = "waterlogging_drain_blockage"
    ILLEGAL_DUMPING = "illegal_dumping_burning"
    DAMAGED_FOOTPATH = "damaged_footpath"
    FALLEN_TREE = "fallen_tree"
    STRAY_ANIMALS = "stray_animals"
    OPEN_MANHOLE = "open_manhole"
    ENCROACHMENT = "encroachment"
    NOISE_AIR_POLLUTION = "noise_air_pollution"
    LANDSLIDE_DEBRIS = "landslide_debris_on_road"
    OTHER = "other"


class EscalationLevel(StrEnum):
    L1 = "L1"
    L2 = "L2"
    L3 = "L3"


class NotificationType(StrEnum):
    IN_APP = "in_app"
    EMAIL = "email"
    SMS = "sms"
    WHATSAPP = "whatsapp"
