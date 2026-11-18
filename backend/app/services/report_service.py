"""Report generation service producing PDF, CSV, and HTML monthly civic summaries."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.ai_prediction import AICorrection, AIPrediction
from app.models.complaint import Complaint
from app.models.department import Department
from app.models.enums import ComplaintStatus
from app.models.ward import Ward


class ReportService:
    """Service for executive civic intelligence reports (F9)."""

    def __init__(self, db: AsyncSession, tenant_id: int | None = None) -> None:
        self.db = db
        self.tenant_id = tenant_id

    async def get_report_data(self) -> dict[str, Any]:
        """Aggregate comprehensive metrics for reporting."""
        tenant_filter = (
            [Complaint.tenant_id == self.tenant_id] if self.tenant_id is not None else []
        )
        total_q = await self.db.execute(
            select(func.count(Complaint.id)).where(*tenant_filter)
        )
        total = total_q.scalar() or 0

        resolved_q = await self.db.execute(
            select(func.count(Complaint.id)).where(
                *tenant_filter,
                Complaint.status.in_([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED])
            )
        )
        resolved = resolved_q.scalar() or 0

        breached_q = await self.db.execute(
            select(func.count(Complaint.id)).where(
                *tenant_filter,
                Complaint.is_sla_breached == True,  # noqa: E712
            )
        )
        breached = breached_q.scalar() or 0

        sla_rate = round(max(0.0, 100.0 - (breached / total * 100.0)), 1) if total > 0 else 100.0

        # AI Corrections vs total AI triage
        ai_corrections_stmt = (
            select(func.count(AICorrection.id))
            .join(AIPrediction, AICorrection.prediction_id == AIPrediction.id)
            .join(Complaint, AIPrediction.complaint_id == Complaint.id)
        )
        if self.tenant_id is not None:
            ai_corrections_stmt = ai_corrections_stmt.where(
                Complaint.tenant_id == self.tenant_id
            )
        ai_corrections_q = await self.db.execute(ai_corrections_stmt)
        ai_corrections_count = ai_corrections_q.scalar() or 0
        ai_accuracy = round(max(0.0, 100.0 - (ai_corrections_count / max(1, total) * 100.0)), 1)

        # Department performance
        dept_filters = (
            [Department.tenant_id == self.tenant_id]
            if self.tenant_id is not None
            else []
        )
        depts_res = await self.db.execute(
            select(Department).where(*dept_filters).order_by(Department.name)
        )
        departments = depts_res.scalars().all()
        dept_rows = []
        for d in departments:
            d_total_q = await self.db.execute(
                select(func.count(Complaint.id)).where(
                    *tenant_filter,
                    Complaint.department_id == d.id,
                )
            )
            d_tot = d_total_q.scalar() or 0
            d_res_q = await self.db.execute(
                select(func.count(Complaint.id)).where(
                    *tenant_filter,
                    Complaint.department_id == d.id,
                    Complaint.status.in_([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED]),
                )
            )
            d_res = d_res_q.scalar() or 0
            d_breach_q = await self.db.execute(
                select(func.count(Complaint.id)).where(
                    *tenant_filter,
                    Complaint.department_id == d.id,
                    Complaint.is_sla_breached == True,  # noqa: E712
                )
            )
            d_br = d_breach_q.scalar() or 0
            comp = round(100.0 - (d_br / d_tot * 100.0), 1) if d_tot > 0 else 100.0
            dept_rows.append({
                "name": d.name,
                "code": d.slug.upper(),
                "total": d_tot,
                "resolved": d_res,
                "breached": d_br,
                "compliance": f"{comp}%",
            })

        # Top 10 unresolved tickets
        unresolved_q = await self.db.execute(
            select(Complaint)
            .options(selectinload(Complaint.ward), selectinload(Complaint.department))
            .where(
                *tenant_filter,
                Complaint.status.not_in([ComplaintStatus.RESOLVED, ComplaintStatus.VERIFIED, ComplaintStatus.CLOSED])
            )
            .order_by(Complaint.created_at.asc())
            .limit(10)
        )
        unresolved = unresolved_q.scalars().all()
        top_unresolved = [
            {
                "tracking_id": c.tracking_id,
                "title": c.title,
                "category": c.category,
                "priority": c.priority,
                "status": c.status,
                "ward": c.ward.name if c.ward else "General",
                "days_open": (datetime.now(timezone.utc) - (c.created_at.replace(tzinfo=timezone.utc) if not c.created_at.tzinfo else c.created_at)).days,
            }
            for c in unresolved
        ]

        return {
            "city": "Dehradun Municipal Corporation",
            "period": datetime.now(timezone.utc).strftime("%B %Y"),
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "total_complaints": total,
            "resolved_complaints": resolved,
            "breached_complaints": breached,
            "sla_compliance_rate": f"{sla_rate}%",
            "ai_accuracy": f"{ai_accuracy}%",
            "ai_corrections": ai_corrections_count,
            "departments": dept_rows,
            "top_unresolved": top_unresolved,
        }

    async def generate_csv(self) -> str:
        """Export all complaints as CSV."""
        stmt = (
            select(Complaint)
            .options(selectinload(Complaint.ward), selectinload(Complaint.department))
        )
        if self.tenant_id is not None:
            stmt = stmt.where(Complaint.tenant_id == self.tenant_id)
        stmt = stmt.order_by(Complaint.created_at.desc())
        res = await self.db.execute(stmt)
        complaints = res.scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Tracking ID",
            "Title",
            "Category",
            "Priority",
            "Status",
            "Ward",
            "Department",
            "SLA Breached",
            "Latitude",
            "Longitude",
            "Address",
            "Created At",
            "Resolved At",
            "Citizen Rating",
        ])

        for c in complaints:
            writer.writerow([
                c.tracking_id,
                c.title,
                c.category,
                c.priority,
                c.status,
                c.ward.name if c.ward else "",
                c.department.name if c.department else "",
                "YES" if c.is_sla_breached else "NO",
                c.latitude,
                c.longitude,
                c.address or "",
                c.created_at.isoformat() if c.created_at else "",
                c.resolved_at.isoformat() if c.resolved_at else "",
                c.citizen_rating or "",
            ])

        return output.getvalue()

    async def generate_html(self) -> str:
        """Generate executive HTML preview report."""
        data = await self.get_report_data()

        dept_html = "".join([
            f"<tr><td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{d['name']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;'>{d['total']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;'>{d['resolved']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;color:#e11d48;'>{d['breached']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;font-weight:bold;color:#059669;'>{d['compliance']}</td></tr>"
            for d in data["departments"]
        ])

        unresolved_html = "".join([
            f"<tr><td style='padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;'>{u['tracking_id']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{u['title']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{u['category']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{u['priority'].upper()}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{u['ward']}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;'>{u['days_open']} days</td></tr>"
            for u in data["top_unresolved"]
        ])

        html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>CivicAI Monthly Intelligence Report — {data['city']}</title>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }}
  .container {{ max-width: 900px; margin: 0 auto; background: #ffffff; padding: 32px; border-radius: 16px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }}
  .header {{ border-bottom: 2px solid #f59e0b; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; }}
  .title {{ font-size: 24px; font-weight: 800; color: #0b1220; margin: 0; }}
  .subtitle {{ color: #64748b; font-size: 14px; margin-top: 4px; }}
  .kpi-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }}
  .kpi-card {{ background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; }}
  .kpi-val {{ font-size: 24px; font-weight: 800; color: #0b1220; }}
  .kpi-label {{ font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-top: 4px; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }}
  th {{ background: #f1f5f9; padding: 10px; text-align: left; font-weight: 600; color: #334155; }}
  .section {{ margin-bottom: 32px; }}
  .section-title {{ font-size: 16px; font-weight: 700; color: #0b1220; margin-bottom: 8px; }}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div>
      <h1 class="title">🏛️ {data['city']}</h1>
      <div class="subtitle">Executive Civic Intelligence & SLA Performance Summary — {data['period']}</div>
    </div>
    <div style="font-size:12px;color:#64748b;text-align:right;">Generated {data['generated_at']}</div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-val">{data['total_complaints']}</div>
      <div class="kpi-label">Total Complaints</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val" style="color:#059669;">{data['resolved_complaints']}</div>
      <div class="kpi-label">Resolved</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val" style="color:#2563eb;">{data['sla_compliance_rate']}</div>
      <div class="kpi-label">SLA Compliance</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val" style="color:#d97706;">{data['ai_accuracy']}</div>
      <div class="kpi-label">AI Triage Accuracy</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Department SLA Performance</div>
    <table>
      <thead>
        <tr>
          <th>Department</th>
          <th style="text-align:center;">Total</th>
          <th style="text-align:center;">Resolved</th>
          <th style="text-align:center;">Breached</th>
          <th style="text-align:center;">SLA Rate</th>
        </tr>
      </thead>
      <tbody>
        {dept_html}
      </tbody>
    </table>
  </div>

  <div class="section">
    <div class="section-title">Top 10 Longest Open Grievances</div>
    <table>
      <thead>
        <tr>
          <th>Tracking ID</th>
          <th>Title</th>
          <th>Category</th>
          <th>Priority</th>
          <th>Ward</th>
          <th style="text-align:center;">Age</th>
        </tr>
      </thead>
      <tbody>
        {unresolved_html}
      </tbody>
    </table>
  </div>
</div>
</body>
</html>"""
        return html

    async def generate_pdf(self) -> bytes:
        """Generate high-resolution printable PDF report with ReportLab."""
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors

        data = await self.get_report_data()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        story = []

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "TitleStyle",
            parent=styles["Heading1"],
            fontSize=18,
            leading=22,
            textColor=colors.HexColor("#0B1220"),
        )
        subtitle_style = ParagraphStyle(
            "SubTitleStyle",
            parent=styles["Normal"],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor("#64748B"),
        )
        section_style = ParagraphStyle(
            "SectionStyle",
            parent=styles["Heading2"],
            fontSize=13,
            leading=16,
            textColor=colors.HexColor("#0B1220"),
            spaceBefore=14,
            spaceAfter=6,
        )

        # Header
        story.append(Paragraph(f"CivicAI Executive Intelligence: {data['city']}", title_style))
        story.append(Paragraph(f"Period: {data['period']} | Generated: {data['generated_at']}", subtitle_style))
        story.append(Spacer(1, 14))

        # KPI summary table
        kpi_table_data = [
            ["Total Grievances", "Resolved", "SLA Compliance", "AI Triage Accuracy"],
            [str(data['total_complaints']), str(data['resolved_complaints']), data['sla_compliance_rate'], data['ai_accuracy']],
        ]
        t = Table(kpi_table_data, colWidths=[135, 135, 135, 135])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor("#334155")),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ]))
        story.append(t)
        story.append(Spacer(1, 14))

        # Department Table
        story.append(Paragraph("Department SLA Performance", section_style))
        dept_table_data = [["Department", "Total", "Resolved", "Breached", "Compliance"]]
        for d in data["departments"]:
            dept_table_data.append([d["name"], str(d["total"]), str(d["resolved"]), str(d["breached"]), d["compliance"]])

        dt = Table(dept_table_data, colWidths=[200, 80, 80, 80, 100])
        dt.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#F8FAFC")),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))
        story.append(dt)

        doc.build(story)
        buffer.seek(0)
        return buffer.getvalue()
