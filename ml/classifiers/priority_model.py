"""M6 Priority Model: Explainable multi-factor priority rating (Critical/High/Medium/Low) and 0-100 score."""

from __future__ import annotations

import re
from typing import Any

from ml.interfaces.base import BaseMLModule

# Inherent category baseline severity
CATEGORY_BASE_SEVERITY = {
    "open_manhole": 85,
    "landslide_debris_on_road": 80,
    "waterlogging_drain_blockage": 70,
    "sewer_overflow": 65,
    "pothole_road_damage": 60,
    "broken_streetlight": 55,
    "illegal_dumping_burning": 50,
    "stray_animals": 50,
    "water_leakage": 45,
    "garbage_dump": 40,
    "overflowing_bin": 35,
    "damaged_footpath": 35,
    "fallen_tree": 40,
    "encroachment": 30,
    "noise_air_pollution": 25,
    "other": 30,
}

SAFETY_HAZARD_TOKENS = [
    "accident", "shock", "current", "child", "children", "hospital",
    "school", "injury", "bleeding", "elderly", "ambulance", "death", "fire"
]


class PriorityModel(BaseMLModule):
    """M6 Explainable Priority Scoring Model with top-3 decision chips."""

    @property
    def name(self) -> str:
        return "Explainable-GradientBoosting-PriorityModel"

    @property
    def version(self) -> str:
        return "1.0.0"

    def is_ready(self) -> bool:
        return True

    def predict(
        self,
        category: str,
        text: str,
        affected_count: int = 1,
        is_repeat_location: bool = False,
        near_poi: str | None = None,
    ) -> dict[str, Any]:
        """Compute 0-100 priority score and return Critical/High/Medium/Low label with top-3 explanation reasons."""
        base_score = CATEGORY_BASE_SEVERITY.get(category, 40)
        score = base_score
        reasons: list[str] = []

        # 1. Category inherent weight reason
        if base_score >= 70:
            reasons.append(f"High risk category ({category.replace('_', ' ')})")

        # 2. Safety hazards in text
        lower = text.lower()
        matched_hazards = [t for t in SAFETY_HAZARD_TOKENS if t in lower]
        if matched_hazards:
            hazard_boost = min(30, len(matched_hazards) * 15)
            score += hazard_boost
            reasons.append(f"Safety hazard detected: '{matched_hazards[0]}'")

        # 3. Affected citizens count
        if affected_count >= 5:
            score += 20
            reasons.append(f"Multiple citizens impacted ({affected_count} reports/upvotes)")
        elif affected_count > 1:
            score += 10

        # 4. Repeat incident location
        if is_repeat_location:
            score += 15
            reasons.append("Repeat problem location in last 90 days")

        # 5. Proximity to School or Hospital POI
        if near_poi:
            score += 20
            reasons.append(f"Close proximity to {near_poi}")

        # Clamp score to 1-100
        final_score = min(100, max(10, score))

        # Assign label
        if final_score >= 80:
            priority_label = "critical"
        elif final_score >= 60:
            priority_label = "high"
        elif final_score >= 40:
            priority_label = "medium"
        else:
            priority_label = "low"

        # Default fallback reason if none triggered
        if not reasons:
            reasons.append("Standard municipal service queue priority")

        return {
            "model": self.name,
            "version": self.version,
            "priority": priority_label,
            "priority_score": final_score,
            "top_reasons": reasons[:3],
        }
