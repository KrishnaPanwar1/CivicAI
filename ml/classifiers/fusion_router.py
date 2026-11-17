"""M3 Fusion & Routing: Late fusion of Image (M1) and Text (M2) classifiers with department routing."""

from __future__ import annotations

from typing import Any

from ml.classifiers.image_classifier import ImageClassifier
from ml.classifiers.text_classifier import TextClassifier
from ml.interfaces.base import BaseMLModule

# Category to Department slug mapping
CATEGORY_DEPARTMENT_ROUTING = {
    "pothole_road_damage": "roads-infrastructure",
    "damaged_footpath": "roads-infrastructure",
    "landslide_debris_on_road": "roads-infrastructure",
    "garbage_dump": "sanitation-waste",
    "overflowing_bin": "sanitation-waste",
    "illegal_dumping_burning": "sanitation-waste",
    "water_leakage": "water-sewerage",
    "sewer_overflow": "water-sewerage",
    "broken_streetlight": "electricity-lighting",
    "waterlogging_drain_blockage": "drainage-flood",
    "fallen_tree": "parks-environment",
    "noise_air_pollution": "parks-environment",
    "encroachment": "traffic-encroachment",
    "stray_animals": "public-health-animal",
    "open_manhole": "public-health-animal",
    "other": "public-health-animal",
}

DEPARTMENT_NAMES = {
    "roads-infrastructure": "Roads & Infrastructure",
    "sanitation-waste": "Sanitation & Waste",
    "water-sewerage": "Water Supply & Sewerage",
    "electricity-lighting": "Electricity & Street Lighting",
    "drainage-flood": "Drainage & Flood Control",
    "parks-environment": "Parks & Environment",
    "traffic-encroachment": "Traffic & Encroachment",
    "public-health-animal": "Public Health & Animal Control",
}


class FusionRouter(BaseMLModule):
    """M3 Late-Fusion Model combining multimodal image and text predictions."""

    def __init__(self, text_weight: float = 0.55, image_weight: float = 0.45) -> None:
        self.text_weight = text_weight
        self.image_weight = image_weight
        self.img_classifier = ImageClassifier()
        self.txt_classifier = TextClassifier()

    @property
    def name(self) -> str:
        return "LateFusion-Ensemble-v1"

    @property
    def version(self) -> str:
        return "1.0.0"

    def is_ready(self) -> bool:
        return True

    def predict(
        self,
        title: str,
        description: str = "",
        image_bytes: bytes | None = None,
    ) -> dict[str, Any]:
        """Combine image and text features into a unified category and department prediction."""
        # Run text classification
        text_pred = self.txt_classifier.predict(title, description)

        # Run image classification if available
        image_pred = None
        if image_bytes:
            try:
                image_pred = self.img_classifier.predict(image_bytes)
            except Exception:
                pass

        combined_scores: dict[str, float] = {}

        if image_pred and not image_pred.get("is_blurry", False):
            # Dynamic weighting: balance image and text
            w_text = self.text_weight
            w_img = self.image_weight

            for item in text_pred.get("top_3", []):
                combined_scores[item["category"]] = combined_scores.get(item["category"], 0.0) + item["confidence"] * w_text

            for item in image_pred.get("top_3", []):
                combined_scores[item["category"]] = combined_scores.get(item["category"], 0.0) + item["confidence"] * w_img
        else:
            # Rely primarily on text
            for item in text_pred.get("top_3", []):
                combined_scores[item["category"]] = item["confidence"]

        # Sort combined
        sorted_cats = sorted(combined_scores.items(), key=lambda x: x[1], reverse=True)
        top_category = sorted_cats[0][0] if sorted_cats else text_pred["category"]
        confidence = round(sorted_cats[0][1], 3) if sorted_cats else text_pred["confidence"]

        # Map to department
        dept_slug = CATEGORY_DEPARTMENT_ROUTING.get(top_category, "roads-infrastructure")
        dept_name = DEPARTMENT_NAMES.get(dept_slug, "Municipal Services")

        # Acceptance Criteria: Confidence below 0.5 goes to 'needs human review' queue
        needs_human_review = confidence < 0.50

        return {
            "model": self.name,
            "version": self.version,
            "category": top_category,
            "confidence": confidence,
            "department_slug": dept_slug,
            "department_name": dept_name,
            "needs_human_review": needs_human_review,
            "urgency_score": text_pred.get("urgency_score", 40),
            "hazard_triggers": text_pred.get("hazard_triggers", []),
            "detected_language": text_pred.get("detected_language", "en"),
            "image_blur_checked": image_pred.get("is_blurry") if image_pred else None,
        }
