"""M4 Duplicate Detector: Two-stage spatial candidate filter and multimodal similarity scoring."""

from __future__ import annotations

import math
from typing import Any

from app.utils.geo import haversine_distance
from ml.interfaces.base import BaseMLModule


def hamming_distance(hex1: str, hex2: str) -> int:
    """Calculate the Hamming distance between two 16-hex perceptual hashes."""
    try:
        val1 = int(hex1, 16)
        val2 = int(hex2, 16)
        return bin(val1 ^ val2).count("1")
    except Exception:
        return 64


def jaccard_text_similarity(s1: str, s2: str) -> float:
    """Token set Jaccard similarity fallback for text embeddings."""
    set1 = set(s1.lower().split())
    set2 = set(s2.lower().split())
    if not set1 or not set2:
        return 0.0
    intersection = len(set1.intersection(set2))
    union = len(set1.union(set2))
    return round(intersection / union, 3)


class DuplicateDetector(BaseMLModule):
    """M4 Two-stage duplicate complaint detector.

    Stage 1: Spatial filter (within radius_meters, default 150m) and category check
    Stage 2: Multimodal score = 0.5 * text + 0.3 * image + 0.2 * distance_decay
    """

    def __init__(self, radius_meters: float = 150.0) -> None:
        self.radius_meters = radius_meters

    @property
    def name(self) -> str:
        return "TwoStage-Multimodal-DuplicateDetector"

    @property
    def version(self) -> str:
        return "1.0.0"

    def is_ready(self) -> bool:
        return True

    def calculate_similarity_score(
        self,
        new_text: str,
        existing_text: str,
        distance_meters: float,
        new_phash: str | None = None,
        existing_phash: str | None = None,
    ) -> float:
        """Compute the weighted multimodal similarity score."""
        # 1. Text similarity (weight: 0.5)
        text_sim = jaccard_text_similarity(new_text, existing_text)

        # 2. Image similarity via pHash Hamming distance (weight: 0.3)
        if new_phash and existing_phash and len(new_phash) == len(existing_phash):
            h_dist = hamming_distance(new_phash, existing_phash)
            # 0-4 Hamming distance: very similar (0.85 - 1.0)
            # > 16 distance: unrelated
            img_sim = max(0.0, 1.0 - (h_dist / 32.0))
        else:
            # If no image hash to compare, fall back to text similarity
            img_sim = text_sim

        # 3. Distance decay (weight: 0.2)
        # 0 meters -> 1.0, 150 meters -> 0.0
        dist_factor = max(0.0, 1.0 - (distance_meters / self.radius_meters))

        total_score = (0.5 * text_sim) + (0.3 * img_sim) + (0.2 * dist_factor)
        return round(total_score, 3)

    def predict(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        """Alias predict to find_duplicates."""
        return self.find_duplicates(*args, **kwargs)

    def find_duplicates(
        self,
        new_complaint: dict[str, Any],
        recent_complaints: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Scan candidate complaints in the vicinity and evaluate duplicate status."""
        new_lat = new_complaint["latitude"]
        new_lon = new_complaint["longitude"]
        new_cat = new_complaint.get("category", "")
        new_text = f"{new_complaint.get('title', '')} {new_complaint.get('description', '')}"
        new_phash = new_complaint.get("image_hash")

        matches = []

        for candidate in recent_complaints:
            cand_lat = candidate["latitude"]
            cand_lon = candidate["longitude"]

            # Stage 1: Spatial filter
            dist_m = haversine_distance(new_lat, new_lon, cand_lat, cand_lon)
            if dist_m > self.radius_meters:
                continue

            # Category filter (exact match or same high-level domain)
            cand_cat = candidate.get("category", "")
            if new_cat and cand_cat and new_cat != cand_cat:
                continue

            # Stage 2: Multimodal score
            cand_text = f"{candidate.get('title', '')} {candidate.get('description', '')}"
            cand_phash = candidate.get("image_hash")

            score = self.calculate_similarity_score(
                new_text=new_text,
                existing_text=cand_text,
                distance_meters=dist_m,
                new_phash=new_phash,
                existing_phash=cand_phash,
            )

            matches.append({
                "parent_id": candidate["id"],
                "tracking_id": candidate["tracking_id"],
                "title": candidate["title"],
                "distance_meters": round(dist_m, 1),
                "similarity_score": score,
            })

        # Sort by similarity score
        matches.sort(key=lambda x: x["similarity_score"], reverse=True)
        top_match = matches[0] if matches else None

        # Determine duplicate action per specification:
        # Score > 0.82: auto-link
        # 0.65 - 0.82: prompt "Same problem? Add Me too"
        # < 0.65: unique
        action = "unique"
        if top_match:
            if top_match["similarity_score"] >= 0.82:
                action = "auto_link"
            elif top_match["similarity_score"] >= 0.65:
                action = "prompt_me_too"

        return {
            "action": action,
            "top_match": top_match,
            "candidates_count": len(matches),
            "candidates": matches[:5],
        }
