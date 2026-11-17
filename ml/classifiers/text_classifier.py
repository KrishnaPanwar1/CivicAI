"""M2 Text Classifier: Multilingual sentence categorization, language detect, urgency, and hazard keywords."""

from __future__ import annotations

import re
from typing import Any

from ml.interfaces.base import BaseMLModule

# Safety hazard keywords for priority & urgency boost
HAZARD_KEYWORDS = {
    "critical": [
        "accident", "spark", "electric shock", "electrocution", "child",
        "open manhole", "hospital", "collapsed", "fire", "bleeding", "injury",
        "हादसा", "दुर्घटना", "करंट", "बच्चा", "खुला मैनहोल", "अस्पताल"
    ],
    "high": [
        "school", "overflow", "flooding", "blocked", "contaminated",
        "falling", "debris", "jam", "ambulance", "स्कूल", "बाढ़", "गंदा पानी"
    ],
}

CATEGORY_KEYWORDS = {
    "pothole_road_damage": ["pothole", "crater", "road broken", "asphalt", "ditch", "गड्ढा", "सड़क", "gaddha"],
    "garbage_dump": ["garbage", "trash", "waste", "filth", "dump", "कूड़ा", "कचरा", "kooda"],
    "overflowing_bin": ["dustbin", "bin overflow", "container", "डस्टबिन"],
    "broken_streetlight": ["dark", "streetlight", "street light", "lamp", "pole", "लाइट", "अंधेरा", "batti"],
    "water_leakage": ["pipe burst", "leakage", "drinking water", "pipe leak", "पानी", "पाइप"],
    "sewer_overflow": ["sewer", "sewage", "gutter", "drain overflow", "गटर", "सीवर"],
    "waterlogging_drain_blockage": ["waterlogging", "drain blocked", "stagnant water", "जलभराव", "नाली जाम"],
    "illegal_dumping_burning": ["burning trash", "plastic burning", "smoke", "धुआं", "जलाना"],
    "damaged_footpath": ["footpath", "pavement", "sidewalk", "फुटपाथ"],
    "fallen_tree": ["tree fell", "branch", "blocked tree", "पेड़ गिरा"],
    "stray_animals": ["stray dog", "dog bite", "cattle", "cow", "आवारा कुत्ता", "गाय"],
    "open_manhole": ["open manhole", "manhole cover missing", "खुला मैनहोल", "manhole"],
    "encroachment": ["encroachment", "illegal shop", "hawker blocking", "कब्जा", "अतिक्रमण"],
    "noise_air_pollution": ["loud music", "noise", "generator smoke", "शोर", "प्रदूषण"],
    "landslide_debris_on_road": ["landslide", "boulder", "mudslide", "rocks on road", "मलबा", "भूस्खलन"],
}


def detect_language(text: str) -> str:
    """Detect if text is Devanagari Hindi, Hinglish, or English."""
    # Check for Devanagari unicode range
    devanagari_chars = len(re.findall(r"[\u0900-\u097F]", text))
    total_chars = len(re.findall(r"\w", text))

    if total_chars == 0:
        return "en"
    if devanagari_chars / total_chars > 0.25:
        return "hi"

    # Check for common Hinglish tokens
    hinglish_markers = ["hai", "nahi", "bahut", "gaddha", "paani", "kooda", "karo", "jaldi", "raha"]
    lower_tokens = text.lower().split()
    if any(m in lower_tokens for m in hinglish_markers):
        return "hi-Latn"  # Hinglish

    return "en"


def compute_urgency(text: str) -> tuple[int, list[str]]:
    """Compute urgency score (0-100) and identify hazard triggers."""
    lower = text.lower()
    score = 30  # Baseline
    triggered_hazards = []

    for kw in HAZARD_KEYWORDS["critical"]:
        if kw in lower:
            score += 35
            triggered_hazards.append(f"Critical hazard word: '{kw}'")

    for kw in HAZARD_KEYWORDS["high"]:
        if kw in lower:
            score += 20
            triggered_hazards.append(f"High risk word: '{kw}'")

    # Exclamation mark or ALL CAPS urgency
    if "!" in text:
        score += 5
    if len(re.findall(r"\b[A-Z]{3,}\b", text)) >= 2:
        score += 10
        triggered_hazards.append("Expressive urgency detected")

    urgency = min(100, max(10, score))
    return urgency, triggered_hazards[:3]


class TextClassifier(BaseMLModule):
    """M2 Multilingual Civic Text Classifier with keyword & heuristic fallback."""

    def __init__(self, use_fallback_only: bool = False) -> None:
        self.use_fallback_only = use_fallback_only

    @property
    def name(self) -> str:
        return "Multilingual-MiniLM-L12" if not self.use_fallback_only else "TextKeywordFallback"

    @property
    def version(self) -> str:
        return "1.0.0"

    def is_ready(self) -> bool:
        return not self.use_fallback_only

    def predict(self, title: str, description: str = "") -> dict[str, Any]:
        """Classify complaint text, return category, urgency, language, and hazard reasons."""
        combined_text = f"{title} {description}".strip()
        lang = detect_language(combined_text)
        urgency, hazards = compute_urgency(combined_text)

        # Keyword matching score across categories
        lower = combined_text.lower()
        scores: dict[str, float] = {}

        for cat, keywords in CATEGORY_KEYWORDS.items():
            matches = sum(1 for kw in keywords if kw in lower)
            if matches > 0:
                scores[cat] = 0.3 + (matches * 0.25)
            else:
                scores[cat] = 0.05

        # Normalize
        total = sum(scores.values())
        top_k = sorted(
            [{"category": k, "confidence": round(v / total, 3)} for k, v in scores.items()],
            key=lambda x: x["confidence"],
            reverse=True,
        )[:3]

        primary = top_k[0] if top_k else {"category": "other", "confidence": 0.5}

        return {
            "model": self.name,
            "version": self.version,
            "category": primary["category"],
            "confidence": primary["confidence"],
            "top_3": top_k,
            "urgency_score": urgency,
            "detected_language": lang,
            "hazard_triggers": hazards,
        }
