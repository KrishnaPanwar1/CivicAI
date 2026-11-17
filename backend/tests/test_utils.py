"""Tests for utility functions."""

from __future__ import annotations

import pytest

from app.utils.tracking_id import generate_tracking_id
from app.utils.geo import haversine_distance, point_in_polygon


class TestTrackingId:
    """Tests for tracking ID generation."""

    def test_format(self):
        """Tracking ID follows CVC-YYYY-XXXXXX format."""
        tid = generate_tracking_id()
        parts = tid.split("-")
        assert len(parts) == 3
        assert parts[0] == "CVC"
        assert len(parts[1]) == 4  # year
        assert len(parts[2]) == 6  # hex
        assert parts[2] == parts[2].upper()

    def test_uniqueness(self):
        """Multiple IDs should be unique."""
        ids = {generate_tracking_id() for _ in range(100)}
        assert len(ids) == 100

    def test_custom_prefix(self):
        """Custom prefix works."""
        tid = generate_tracking_id(prefix="TEST")
        assert tid.startswith("TEST-")


class TestHaversineDistance:
    """Tests for haversine distance calculation."""

    def test_same_point(self):
        """Distance from a point to itself is 0."""
        assert haversine_distance(30.0, 78.0, 30.0, 78.0) == 0.0

    def test_known_distance(self):
        """Distance between Dehradun and Delhi (~205 km)."""
        distance = haversine_distance(
            30.3165, 78.0322,  # Dehradun
            28.6139, 77.2090,  # Delhi
        )
        assert 200_000 < distance < 215_000  # ~205 km

    def test_short_distance(self):
        """Nearby points should have small distance."""
        distance = haversine_distance(30.3165, 78.0322, 30.3175, 78.0332)
        assert distance < 200  # within 200 meters


class TestPointInPolygon:
    """Tests for point-in-polygon checks."""

    def test_point_inside(self):
        """Point inside a polygon returns True."""
        polygon = {
            "type": "Polygon",
            "coordinates": [[[78.0, 30.0], [78.1, 30.0], [78.1, 30.1], [78.0, 30.1], [78.0, 30.0]]],
        }
        assert point_in_polygon(30.05, 78.05, polygon) is True

    def test_point_outside(self):
        """Point outside a polygon returns False."""
        polygon = {
            "type": "Polygon",
            "coordinates": [[[78.0, 30.0], [78.1, 30.0], [78.1, 30.1], [78.0, 30.1], [78.0, 30.0]]],
        }
        assert point_in_polygon(31.0, 79.0, polygon) is False
