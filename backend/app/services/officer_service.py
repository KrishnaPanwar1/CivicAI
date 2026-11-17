"""Officer, Field Worker, and Admin workflow service: assignment, SLA escalation, AI corrections, and audit logging."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ai_prediction import AICorrection, AIPrediction
from app.models.assignment import Assignment
from app.models.audit import AuditLog
from app.models.complaint import Complaint, ComplaintEvent, ComplaintMedia
from app.models.enums import ComplaintStatus, EscalationLevel, UserRole
from app.models.feedback import Feedback, Notification
from app.models.user import User


class OfficerService:
    """Manages officer queue, reassignment with audit reason, resolution with after-photos, and SLA escalation."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def log_audit(
        self,
        tenant_id: int,
        action: str,
        resource_type: str,
        resource_id: int | None,
        actor: User | None,
        old_val: Any = None,
        new_val: Any = None,
        ip_address: str | None = None,
    ) -> AuditLog:
        """Create an immutable audit log entry."""
        log = AuditLog(
            tenant_id=tenant_id,
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else "system",
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            old_value=json.dumps(old_val) if old_val is not None else None,
            new_value=json.dumps(new_val) if new_val is not None else None,
            ip_address=ip_address,
        )
        self.db.add(log)
        return log

    async def assign_complaint(
        self,
        complaint_id: int,
        assignee_id: int,
        actor: User,
        reason: str | None = None,
    ) -> Complaint:
        """Assign or reassign a complaint to an officer or field worker.

        Requires a reason for reassignment as per F5 acceptance criteria.
        """
        complaint = await self.db.get(Complaint, complaint_id)
        if not complaint:
            raise ValueError(f"Complaint #{complaint_id} not found")

        old_assignee_id = complaint.assigned_to_id
        if old_assignee_id and old_assignee_id != assignee_id and not reason:
            raise ValueError("Reassigning to a different officer requires a valid reason.")

        assignee = await self.db.get(User, assignee_id)
        if not assignee or not assignee.is_active:
            raise ValueError("Target assignee not found or inactive")

        # Deactivate previous active assignment
        if old_assignee_id:
            old_assign_stmt = select(Assignment).where(
                Assignment.complaint_id == complaint_id,
                Assignment.is_active == True,
            )
            old_assignment = (await self.db.execute(old_assign_stmt)).scalar_one_or_none()
            if old_assignment:
                old_assignment.is_active = False
                old_assignment.completed_at = datetime.now(timezone.utc)

        # Create new Assignment record
        new_assignment = Assignment(
            complaint_id=complaint_id,
            assignee_id=assignee_id,
            assigned_by_id=actor.id,
            reason=reason,
            is_active=True,
        )
        self.db.add(new_assignment)

        # Update complaint record
        complaint.assigned_to_id = assignee_id
        if complaint.status in (ComplaintStatus.SUBMITTED, ComplaintStatus.AI_TRIAGED):
            complaint.status = ComplaintStatus.ASSIGNED

        # Record timeline event
        event = ComplaintEvent(
            complaint_id=complaint_id,
            event_type="assignment",
            old_value=str(old_assignee_id) if old_assignee_id else None,
            new_value=str(assignee_id),
            description=f"Assigned to {assignee.full_name} ({assignee.role})" + (f". Reason: {reason}" if reason else ""),
            actor_id=actor.id,
            actor_name=actor.full_name,
            is_public=True,
        )
        self.db.add(event)

        # In-app notification for the assignee
        notif = Notification(
            user_id=assignee_id,
            title=f"New Task Assigned: {complaint.tracking_id}",
            message=f"You have been assigned to handle '{complaint.title}' ({complaint.category}).",
            notification_type="in_app",
            reference_type="complaint",
            reference_id=complaint_id,
        )
        self.db.add(notif)

        # Audit log
        await self.log_audit(
            tenant_id=complaint.tenant_id,
            action="assign_complaint",
            resource_type="complaint",
            resource_id=complaint_id,
            actor=actor,
            old_val={"assigned_to_id": old_assignee_id},
            new_val={"assigned_to_id": assignee_id, "reason": reason},
        )

        await self.db.flush()
        return complaint

    async def update_status(
        self,
        complaint_id: int,
        new_status: ComplaintStatus,
        actor: User,
        note: str | None = None,
        after_media_path: str | None = None,
    ) -> Complaint:
        """Update complaint lifecycle status (Acknowledged, In Progress, Resolved, Verified, Rejected)."""
        complaint = await self.db.get(Complaint, complaint_id)
        if not complaint:
            raise ValueError(f"Complaint #{complaint_id} not found")

        old_status = complaint.status
        complaint.status = new_status

        # If resolving, record resolved_at and handle after-photo
        if new_status == ComplaintStatus.RESOLVED:
            complaint.resolved_at = datetime.now(timezone.utc)
            if after_media_path:
                after_media = ComplaintMedia(
                    complaint_id=complaint_id,
                    file_path=after_media_path,
                    file_name="resolution_proof.jpg",
                    file_size=1024,
                    mime_type="image/jpeg",
                    media_type="after",
                    order=99,
                )
                self.db.add(after_media)

        elif new_status == ComplaintStatus.CLOSED or new_status == ComplaintStatus.VERIFIED:
            complaint.closed_at = datetime.now(timezone.utc)

        # Timeline event
        event = ComplaintEvent(
            complaint_id=complaint_id,
            event_type="status_change",
            old_value=old_status,
            new_value=new_status,
            description=note or f"Status transitioned to {new_status.replace('_', ' ').title()}",
            actor_id=actor.id,
            actor_name=actor.full_name,
            is_public=True,
        )
        self.db.add(event)

        # Notify citizen if registered
        if complaint.citizen_id:
            c_notif = Notification(
                user_id=complaint.citizen_id,
                title=f"Complaint Update: {complaint.tracking_id}",
                message=f"Your complaint is now '{new_status.replace('_', ' ').title()}'.",
                notification_type="in_app",
                reference_type="complaint",
                reference_id=complaint_id,
            )
            self.db.add(c_notif)

        # Audit
        await self.log_audit(
            tenant_id=complaint.tenant_id,
            action="status_change",
            resource_type="complaint",
            resource_id=complaint_id,
            actor=actor,
            old_val={"status": old_status},
            new_val={"status": new_status, "note": note},
        )

        await self.db.flush()
        return complaint

    async def record_ai_correction(
        self,
        complaint_id: int,
        corrected_category: str,
        actor: User,
        reason: str | None = None,
    ) -> AICorrection:
        """Officer feedback loop (E4): record corrections of AI categorization for future retraining."""
        complaint = await self.db.get(Complaint, complaint_id)
        if not complaint:
            raise ValueError("Complaint not found")

        old_category = complaint.category
        complaint.category = corrected_category

        # Find or create AIPrediction reference
        pred_stmt = select(AIPrediction).where(
            AIPrediction.complaint_id == complaint_id,
            AIPrediction.prediction_type == "category",
        )
        prediction = (await self.db.execute(pred_stmt)).scalar_one_or_none()

        if not prediction:
            prediction = AIPrediction(
                complaint_id=complaint_id,
                model_name="LateFusion-Ensemble-v1",
                model_version="1.0.0",
                prediction_type="category",
                predicted_value=old_category,
                confidence=complaint.ai_confidence or 0.6,
            )
            self.db.add(prediction)
            await self.db.flush()

        correction = AICorrection(
            prediction_id=prediction.id,
            corrected_by_id=actor.id,
            corrected_value=corrected_category,
            reason=reason or f"Officer manually adjusted category from {old_category} to {corrected_category}",
        )
        self.db.add(correction)

        # Timeline
        event = ComplaintEvent(
            complaint_id=complaint_id,
            event_type="category_correction",
            old_value=old_category,
            new_value=corrected_category,
            description=f"Officer corrected AI category to {corrected_category}. Reason: {reason or 'Manual review'}",
            actor_id=actor.id,
            actor_name=actor.full_name,
            is_public=False,
        )
        self.db.add(event)

        await self.log_audit(
            tenant_id=complaint.tenant_id,
            action="correct_ai_category",
            resource_type="complaint",
            resource_id=complaint_id,
            actor=actor,
            old_val={"category": old_category},
            new_val={"category": corrected_category, "reason": reason},
        )

        await self.db.flush()
        return correction

    async def evaluate_sla_escalations(self, tenant_id: int = 1) -> list[dict[str, Any]]:
        """SLA Auto-Escalation Engine (E5): check open complaints against SLA deadlines.

        Escalates L1 -> L2 -> L3 and flags is_sla_breached.
        """
        now = datetime.now(timezone.utc)
        stmt = select(Complaint).where(
            Complaint.tenant_id == tenant_id,
            Complaint.status.not_in([
                ComplaintStatus.RESOLVED,
                ComplaintStatus.VERIFIED,
                ComplaintStatus.CLOSED,
                ComplaintStatus.REJECTED,
            ]),
            Complaint.sla_deadline.is_not(None),
        )
        res = await self.db.execute(stmt)
        open_complaints = res.scalars().all()

        escalations = []

        for c in open_complaints:
            if not c.sla_deadline:
                continue

            created = c.created_at.replace(tzinfo=timezone.utc) if c.created_at.tzinfo is None else c.created_at
            deadline = c.sla_deadline.replace(tzinfo=timezone.utc) if c.sla_deadline.tzinfo is None else c.sla_deadline
            total_duration = (deadline - created).total_seconds()
            elapsed_seconds = (now - created).total_seconds()

            if total_duration <= 0:
                continue

            elapsed_pct = elapsed_seconds / total_duration

            new_level = None
            if elapsed_pct >= 1.0:
                # SLA breached!
                if not c.is_sla_breached:
                    c.is_sla_breached = True
                new_level = EscalationLevel.L3
            elif elapsed_pct >= 0.75:
                new_level = EscalationLevel.L2
            elif elapsed_pct >= 0.50:
                new_level = EscalationLevel.L1

            if new_level and c.escalation_level != new_level:
                old_lvl = c.escalation_level
                c.escalation_level = new_level

                # Record timeline escalation event
                ev = ComplaintEvent(
                    complaint_id=c.id,
                    event_type="sla_escalation",
                    old_value=old_lvl,
                    new_value=new_level,
                    description=f"Automated SLA Escalation: Reached {new_level} threshold ({int(elapsed_pct * 100)}% of allotted SLA elapsed).",
                    actor_id=None,
                    actor_name="SLA Auto-Escalation Bot",
                    is_public=True,
                )
                self.db.add(ev)

                escalations.append({
                    "complaint_id": c.id,
                    "tracking_id": c.tracking_id,
                    "escalation_level": new_level,
                    "is_breached": c.is_sla_breached,
                    "elapsed_percentage": round(elapsed_pct * 100, 1),
                })

        await self.db.flush()
        return escalations
