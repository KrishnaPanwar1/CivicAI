"""Geometry utilities for ward detection and distance calculations.

Uses Shapely for point-in-polygon operations against ward boundaries.
Stores ward polygons as GeoJSON text in SQLite; uses PostGIS when available.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from shapely.geometry import Point, shape


def haversine_distance(
    lat1: float, lon1: float, lat2: float, lon2: float
) -> float:
    """Calculate the great-circle distance between two points in meters.

    Args:
        lat1, lon1: First point (degrees).
        lat2, lon2: Second point (degrees).

    Returns:
        Distance in meters.
    """
    R = 6371000  # Earth radius in meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)

    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def point_in_polygon(
    lat: float, lon: float, geojson_geometry: dict[str, Any]
) -> bool:
    """Check if a point (lat, lon) is inside a GeoJSON geometry.

    Args:
        lat: Latitude in degrees.
        lon: Longitude in degrees.
        geojson_geometry: A GeoJSON geometry dict (Polygon or MultiPolygon).

    Returns:
        True if the point is inside the geometry.
    """
    point = Point(lon, lat)  # GeoJSON uses lon, lat order
    polygon = shape(geojson_geometry)
    return polygon.contains(point)


def detect_ward(
    lat: float,
    lon: float,
    wards: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Find which ward a point belongs to.

    Args:
        lat: Latitude in degrees.
        lon: Longitude in degrees.
        wards: List of ward dicts, each with 'id', 'name', and 'geometry'
               (GeoJSON geometry dict).

    Returns:
        The matching ward dict, or None if no match.
    """
    point = Point(lon, lat)
    for ward in wards:
        geometry = ward.get("geometry")
        if geometry:
            if isinstance(geometry, str):
                geometry = json.loads(geometry)
            polygon = shape(geometry)
            if polygon.contains(point):
                return ward
    return None


def load_geojson(path: str | Path) -> dict[str, Any]:
    """Load a GeoJSON file from disk.

    Args:
        path: Path to the GeoJSON file.

    Returns:
        Parsed GeoJSON as a dict.
    """
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def check_point_in_city_boundary(
    lat: float,
    lon: float,
    city_boundary: dict[str, Any] | None,
) -> bool:
    """Check if a point is within the city boundary.

    Args:
        lat: Latitude in degrees.
        lon: Longitude in degrees.
        city_boundary: GeoJSON geometry for the city boundary, or None.

    Returns:
        True if inside (or if no boundary is defined).
    """
    if city_boundary is None:
        return True
    return point_in_polygon(lat, lon, city_boundary)


def gps_mismatch_warning(
    exif_lat: float,
    exif_lon: float,
    pin_lat: float,
    pin_lon: float,
    threshold_m: float = 300.0,
) -> bool:
    """Check if EXIF GPS and the user-placed pin are too far apart.

    Args:
        exif_lat, exif_lon: GPS coordinates from EXIF data.
        pin_lat, pin_lon: GPS coordinates from the map pin.
        threshold_m: Maximum allowed distance in meters (default: 300).

    Returns:
        True if the distance exceeds the threshold (warn the user).
    """
    distance = haversine_distance(exif_lat, exif_lon, pin_lat, pin_lon)
    return distance > threshold_m
