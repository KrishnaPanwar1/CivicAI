"""Unified AI Triage Pipeline combining M1 to M7 for instant complaint processing."""

from __future__ import annotations

import time
from typing import Any

from ml.classifiers.eta_model import ETAModel
from ml.classifiers.fusion_router import FusionRouter
from ml.classifiers.priority_model import PriorityModel
from ml.detectors.duplicate_detector import DuplicateDetector


class MLPipeline:
    """Orchestrates end-to-end ML triage for public grievances."""

    def __init__(self) -> None:
        self.router = FusionRouter()
        self.priority_model = PriorityModel()
        self.duplicate_detector = DuplicateDetector()
        self.eta_model = ETAModel()

    def triage_complaint(
        self,
        title: str,
        description: str = "",
        image_bytes: bytes | None = None,
        latitude: float | None = None,
        longitude: float | None = None,
        recent_candidates: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Run complete AI triage in under 3 seconds on CPU.

        Returns:
            - category & confidence (M1 + M2 + M3 fusion)
            - department routing
            - priority & score + top-3 explanation chips (M6)
            - duplicate check results (M4)
            - estimated resolution hours (M7)
            - performance latency in milliseconds
        """
        start_time = time.time()

        # 1. Multimodal fusion categorization & routing (M1 + M2 + M3)
        fusion_res = self.router.predict(
            title=title,
            description=description,
            image_bytes=image_bytes,
        )

        detected_category = fusion_res["category"]
        confidence = fusion_res["confidence"]

        # 2. Priority classification & explainable reasons (M6)
        priority_res = self.priority_model.predict(
            category=detected_category,
            text=f"{title} {description}",
            affected_count=1,
        )

        # 3. Duplicate detection if coordinates and candidates provided (M4)
        duplicate_res = None
        if latitude is not None and longitude is not None and recent_candidates:
            new_doc = {
                "latitude": latitude,
                "longitude": longitude,
                "category": detected_category,
                "title": title,
                "description": description,
            }
            duplicate_res = self.duplicate_detector.find_duplicates(
                new_complaint=new_doc,
                recent_complaints=recent_candidates,
            )

        # 4. ETA model prediction (M7)
        eta_res = self.eta_model.predict(category=detected_category)

        elapsed_ms = int((time.time() - start_time) * 1000)

        return {
            "category": detected_category,
            "confidence": confidence,
            "department_slug": fusion_res["department_slug"],
            "department_name": fusion_res["department_name"],
            "needs_human_review": fusion_res["needs_human_review"],
            "priority": priority_res["priority"],
            "priority_score": priority_res["priority_score"],
            "priority_reasons": priority_res["top_reasons"],
            "urgency_score": fusion_res["urgency_score"],
            "estimated_hours": eta_res["estimated_resolution_hours"],
            "is_monsoon_affected": eta_res["is_monsoon_affected"],
            "duplicate_action": duplicate_res.get("action") if duplicate_res else "unique",
            "top_duplicate_match": duplicate_res.get("top_match") if duplicate_res else None,
            "latency_ms": elapsed_ms,
        }
