"""Officer, Field Worker, and Admin workflow router."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.api.dependencies import DbSession, RequireAdmin, RequireOfficer
from app.models.enums import ComplaintStatus
from app.schemas.complaint import ComplaintResponse
from app.services.officer_service import OfficerService

router = APIRouter(prefix="/officer", tags=["officer-workflows"])


class AssignRequest(BaseModel):
    complaint_id: int
    assignee_id: int
    reason: str | None = None


class StatusUpdateRequest(BaseModel):
    complaint_id: int
    new_status: str
    note: str | None = None
    after_media_path: str | None = None


class AICorrectionRequest(BaseModel):
    complaint_id: int
    corrected_category: str
    reason: str | None = None


@router.post("/assign", response_model=ComplaintResponse)
async def assign_ticket(
    body: AssignRequest,
    officer: RequireOfficer,
    db: DbSession,
) -> ComplaintResponse:
    """Assign or reassign a complaint. Mandatory reason required for reassignment."""
    service = OfficerService(db)
    try:
        updated = await service.assign_complaint(
            complaint_id=body.complaint_id,
            assignee_id=body.assignee_id,
            actor=officer,
            reason=body.reason,
        )
        return ComplaintResponse.model_validate(updated)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/status", response_model=ComplaintResponse)
async def update_complaint_status(
    body: StatusUpdateRequest,
    officer: RequireOfficer,
    db: DbSession,
) -> ComplaintResponse:
    """Progress complaint status (e.g. In Progress, Resolved with after-photo, Verified, Rejected)."""
    service = OfficerService(db)
    try:
        updated = await service.update_status(
            complaint_id=body.complaint_id,
            new_status=ComplaintStatus(body.new_status),
            actor=officer,
            note=body.note,
            after_media_path=body.after_media_path,
        )
        return ComplaintResponse.model_validate(updated)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/correct-ai")
async def correct_ai_prediction(
    body: AICorrectionRequest,
    officer: RequireOfficer,
    db: DbSession,
) -> dict[str, Any]:
    """Officer correction loop (E4): records ground truth for model retraining."""
    service = OfficerService(db)
    try:
        corr = await service.record_ai_correction(
            complaint_id=body.complaint_id,
            corrected_category=body.corrected_category,
            actor=officer,
            reason=body.reason,
        )
        return {
            "id": corr.id,
            "complaint_id": body.complaint_id,
            "corrected_value": corr.corrected_value,
            "message": "AI prediction corrected and logged for retraining.",
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/evaluate-sla")
async def trigger_sla_evaluation(
    officer: RequireOfficer,
    db: DbSession,
) -> dict[str, Any]:
    """Scan open complaints and trigger SLA L1->L2->L3 escalation rules."""
    service = OfficerService(db)
    escalations = await service.evaluate_sla_escalations(tenant_id=officer.tenant_id)
    return {
        "evaluated_count": len(escalations),
        "escalations": escalations,
    }
