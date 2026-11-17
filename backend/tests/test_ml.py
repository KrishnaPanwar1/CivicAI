"""Unit tests for ML modules M1 through M7 and end-to-end pipeline latency."""

from __future__ import annotations

import io
import time
import pytest
from PIL import Image

from ml.classifiers.eta_model import ETAModel
from ml.classifiers.fusion_router import FusionRouter
from ml.classifiers.image_classifier import ImageClassifier, check_blur_laplacian
from ml.classifiers.priority_model import PriorityModel
from ml.classifiers.text_classifier import TextClassifier, compute_urgency, detect_language
from ml.detectors.duplicate_detector import DuplicateDetector, hamming_distance
from ml.detectors.hotspot_detector import HotspotDetector
from ml.pipeline import MLPipeline


def _dummy_image(color=(100, 100, 100), size=(64, 64)) -> Image.Image:
    return Image.new("RGB", size, color=color)


def test_m1_image_classifier_and_blur():
    """M1 detects blur and returns top-3 categories with confidence."""
    img = _dummy_image()
    is_blurry, var = check_blur_laplacian(img)
    # A solid uniform color image has 0 variance (very blurry/flat)
    assert is_blurry is True
    assert var == 0.0

    classifier = ImageClassifier()
    res = classifier.predict(img)
    assert "category" in res
    assert len(res["top_3"]) == 3
    assert res["confidence"] > 0


def test_m2_text_classifier_languages_and_urgency():
    """M2 detects Hindi, Hinglish, English and calculates urgency score."""
    assert detect_language("This is a big pothole near market") == "en"
    assert detect_language("यहाँ सड़क पर बहुत बड़ा गड्ढा है") == "hi"
    assert detect_language("bhai yahan bohot bada gaddha hai jaldi karo") == "hi-Latn"

    urgency, hazards = compute_urgency("Urgent accident happened! Child injured near hospital!")
    assert urgency >= 75
    assert len(hazards) >= 1

    classifier = TextClassifier()
    pred = classifier.predict(
        title="Open manhole near primary school",
        description="Hazardous open drain where kids play",
    )
    assert pred["category"] in ("open_manhole", "waterlogging_drain_blockage")
    assert pred["urgency_score"] >= 60


def test_m3_fusion_router_and_human_review_flag():
    """M3 fuses multimodal predictions and flags low confidence for human review."""
    router = FusionRouter()
    # High confidence clear text
    pred = router.predict(title="Dangerous open manhole cover missing")
    assert pred["department_slug"] in ("public-health-animal", "drainage-flood")
    assert "priority" not in pred or pred.get("confidence") is not None

    # Vague text below 0.5 confidence should flag needs_human_review
    vague_pred = router.predict(title="something weird here")
    assert vague_pred["needs_human_review"] is True


def test_m4_duplicate_detector():
    """M4 spatial and multimodal similarity scoring identifies duplicate complaints."""
    detector = DuplicateDetector(radius_meters=150.0)

    # Identical hashes have 0 distance
    assert hamming_distance("ffff0000ffff0000", "ffff0000ffff0000") == 0
    assert hamming_distance("ffff0000ffff0000", "0000000000000000") == 32

    new_c = {
        "latitude": 30.3165,
        "longitude": 78.0322,
        "category": "pothole_road_damage",
        "title": "Huge pothole on main road",
        "image_hash": "a1b2c3d4e5f6a1b2",
    }
    existing = [
        {
            "id": 101,
            "tracking_id": "CVC-2026-AAA111",
            "latitude": 30.3166,  # ~11 meters away
            "longitude": 78.0323,
            "category": "pothole_road_damage",
            "title": "Huge deep pothole on road",
            "image_hash": "a1b2c3d4e5f6a1b2",
        },
        {
            "id": 102,
            "tracking_id": "CVC-2026-BBB222",
            "latitude": 30.3500,  # ~3.7 km away (far outside 150m)
            "longitude": 78.0322,
            "category": "pothole_road_damage",
            "title": "Another pothole far away",
        },
    ]

    res = detector.find_duplicates(new_c, existing)
    assert res["action"] in ("auto_link", "prompt_me_too")
    assert res["top_match"]["parent_id"] == 101


def test_m5_hotspot_clustering():
    """M5 clusters nearby complaints and generates severity-weighted polygons."""
    detector = HotspotDetector(eps_meters=300.0, min_samples=3)
    complaints = [
        {"id": 1, "latitude": 30.3165, "longitude": 78.0322, "priority": "critical", "category": "pothole_road_damage"},
        {"id": 2, "latitude": 30.3167, "longitude": 78.0324, "priority": "high", "category": "pothole_road_damage"},
        {"id": 3, "latitude": 30.3168, "longitude": 78.0323, "priority": "critical", "category": "pothole_road_damage"},
        # Far isolated point
        {"id": 4, "latitude": 30.3900, "longitude": 78.1000, "priority": "low", "category": "garbage_dump"},
    ]
    hotspots = detector.detect_hotspots(complaints)
    assert len(hotspots) == 1
    assert hotspots[0]["complaints_count"] == 3
    assert hotspots[0]["severity_score"] >= 8.0
    assert "polygon_geojson" in hotspots[0]


def test_m6_priority_model_explainability():
    """M6 computes priority score and returns top-3 human-readable explanation reasons."""
    model = PriorityModel()
    pred = model.predict(
        category="open_manhole",
        text="Open manhole near school where a child was injured!",
        affected_count=7,
        is_repeat_location=True,
    )
    assert pred["priority"] == "critical"
    assert pred["priority_score"] >= 80
    assert len(pred["top_reasons"]) >= 2
    assert any("hazard" in r.lower() or "school" in r.lower() or "impacted" in r.lower() for r in pred["top_reasons"])


def test_m7_eta_model():
    """M7 predicts resolution hours and applies monsoon season factor."""
    model = ETAModel()
    normal_pred = model.predict(category="pothole_road_damage", month=4)
    monsoon_pred = model.predict(category="pothole_road_damage", month=8)
    assert monsoon_pred["estimated_resolution_hours"] > normal_pred["estimated_resolution_hours"]
    assert monsoon_pred["is_monsoon_affected"] is True


def test_pipeline_latency_under_3_seconds():
    """Acceptance criteria F2: complete AI triage finishes in under 3.0 seconds on CPU."""
    pipeline = MLPipeline()
    buf = io.BytesIO()
    _dummy_image().save(buf, format="JPEG")
    img_bytes = buf.getvalue()

    start = time.time()
    res = pipeline.triage_complaint(
        title="Dangerous deep pothole near clock tower",
        description="Vehicles are swerving dangerously into incoming traffic",
        image_bytes=img_bytes,
        latitude=30.3165,
        longitude=78.0322,
    )
    duration = time.time() - start

    assert duration < 3.0, f"Triage took {duration:.2f}s (> 3s threshold)"
    assert res["latency_ms"] < 3000
    assert res["category"] is not None
    assert res["priority"] in ("critical", "high", "medium", "low")
    assert len(res["priority_reasons"]) > 0
