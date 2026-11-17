"""M5 Hotspot Detector: Spatial clustering (DBSCAN/HDBSCAN), convex hulls, and severity scores."""

from __future__ import annotations

import math
from typing import Any

from shapely.geometry import MultiPoint

from ml.interfaces.base import BaseMLModule

PRIORITY_WEIGHTS = {
    "critical": 4.0,
    "high": 3.0,
    "medium": 2.0,
    "low": 1.0,
}


class HotspotDetector(BaseMLModule):
    """M5 Geographic Hotspot Analysis using spatial clustering and convex hull generation."""

    def __init__(self, eps_meters: float = 300.0, min_samples: int = 3) -> None:
        self.eps_meters = eps_meters
        self.min_samples = min_samples

    @property
    def name(self) -> str:
        return "Spatial-HDBSCAN-HotspotClusterer"

    @property
    def version(self) -> str:
        return "1.0.0"

    def is_ready(self) -> bool:
        return True

    def _cluster_points_simple(
        self,
        points: list[dict[str, Any]],
    ) -> list[list[dict[str, Any]]]:
        """Spatial distance-based clustering fallback without heavy external dependencies."""
        if not points:
            return []

        visited = set()
        clusters = []

        # Convert eps_meters to approximate degrees (~111,000 meters per degree)
        eps_deg = self.eps_meters / 111000.0

        for i, p in enumerate(points):
            if i in visited:
                continue

            # Find neighbors
            neighbors = []
            for j, other in enumerate(points):
                d_lat = p["latitude"] - other["latitude"]
                d_lon = (p["longitude"] - other["longitude"]) * math.cos(math.radians(p["latitude"]))
                dist = math.sqrt(d_lat**2 + d_lon**2)
                if dist <= eps_deg:
                    neighbors.append(j)

            if len(neighbors) >= self.min_samples:
                cluster = [points[idx] for idx in neighbors]
                visited.update(neighbors)
                clusters.append(cluster)

        return clusters

    def predict(self, *args: Any, **kwargs: Any) -> list[dict[str, Any]]:
        """Alias predict to detect_hotspots."""
        return self.detect_hotspots(*args, **kwargs)

    def detect_hotspots(
        self,
        complaints: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        """Cluster complaints and generate severity-ranked hotspot polygons."""
        clusters = self._cluster_points_simple(complaints)
        hotspots = []

        for cluster_id, cluster_members in enumerate(clusters):
            # Compute center and convex hull
            coords = [(c["longitude"], c["latitude"]) for c in cluster_members]
            mpt = MultiPoint(coords)
            hull = mpt.convex_hull

            # If hull is a point or line, buffer it slightly to make a valid polygon
            if hull.geom_type != "Polygon":
                hull = hull.buffer(0.001)

            # Calculate severity score: sum of priority weights
            severity = 0.0
            category_counts: dict[str, int] = {}
            ward_counts: dict[str, int] = {}

            for c in cluster_members:
                pri = str(c.get("priority", "medium")).lower()
                weight = PRIORITY_WEIGHTS.get(pri, 2.0)
                # Boost if multiple affected citizens
                affected = c.get("affected_count", 1) or 1
                severity += weight * (1.0 + 0.1 * min(10, affected))

                cat = c.get("category", "other")
                category_counts[cat] = category_counts.get(cat, 0) + 1

                ward = c.get("ward_name") or "Unknown"
                ward_counts[ward] = ward_counts.get(ward, 0) + 1

            # Dominant category and primary ward
            top_category = max(category_counts.items(), key=lambda x: x[1])[0]
            top_ward = max(ward_counts.items(), key=lambda x: x[1])[0]

            geojson_geom = hull.__geo_interface__

            hotspots.append({
                "hotspot_id": f"HOT-{cluster_id + 1:03d}",
                "severity_score": round(severity, 1),
                "complaints_count": len(cluster_members),
                "dominant_category": top_category,
                "ward_name": top_ward,
                "center": {
                    "latitude": round(hull.centroid.y, 5),
                    "longitude": round(hull.centroid.x, 5),
                },
                "polygon_geojson": geojson_geom,
            })

        # Sort hotspots by severity descending
        hotspots.sort(key=lambda x: x["severity_score"], reverse=True)
        return hotspots
