"""Geocoding, reverse geocoding, ward detection, and boundary validation service."""

from __future__ import annotations

import asyncio
import json
import time
from pathlib import Path
from typing import Any

import httpx

from app.core.config import get_settings
from app.utils.geo import (
    check_point_in_city_boundary,
    detect_ward,
    gps_mismatch_warning,
    haversine_distance,
    load_geojson,
)


class GeoService:
    """Handles geocoding, reverse geocoding, and ward detection with caching."""

    _last_request_time: float = 0.0
    _cache: dict[str, Any] = {}

    def __init__(self) -> None:
        self.settings = get_settings()
        self._city_config = self._load_city_config()
        self._boundary_geojson = self._load_boundary_geojson()
        self._wards_geojson = self._load_wards_geojson()

    def _load_city_config(self) -> dict[str, Any]:
        path = Path(self.settings.city_config_path)
        if path.exists():
            with open(path, encoding="utf-8") as f:
                return json.load(f)
        return {
            "city_name": "Dehradun",
            "center": {"latitude": 30.3165, "longitude": 78.0322},
        }

    def _load_boundary_geojson(self) -> dict[str, Any] | None:
        rel_path = self._city_config.get("boundary_geojson")
        if rel_path:
            p = Path(rel_path)
            if not p.is_absolute():
                # Relative to project root
                p = Path(__file__).resolve().parents[3] / rel_path
            if p.exists():
                data = load_geojson(p)
                if data.get("features"):
                    return data["features"][0].get("geometry")
        return None

    def _load_wards_geojson(self) -> list[dict[str, Any]]:
        rel_path = self._city_config.get("wards_geojson")
        if rel_path:
            p = Path(rel_path)
            if not p.is_absolute():
                p = Path(__file__).resolve().parents[3] / rel_path
            if p.exists():
                data = load_geojson(p)
                wards = []
                for feat in data.get("features", []):
                    wards.append({
                        "id": feat.get("properties", {}).get("id"),
                        "code": feat.get("properties", {}).get("code"),
                        "name": feat.get("properties", {}).get("name"),
                        "geometry": feat.get("geometry"),
                        "properties": feat.get("properties", {}),
                    })
                return wards
        return []

    async def _rate_limit_nominatim(self) -> None:
        """Enforce rate limit between external Nominatim calls."""
        interval_sec = self.settings.nominatim_rate_limit_ms / 1000.0
        elapsed = time.time() - GeoService._last_request_time
        if elapsed < interval_sec:
            await asyncio.sleep(interval_sec - elapsed)
        GeoService._last_request_time = time.time()

    async def search_address(self, query: str) -> list[dict[str, Any]]:
        """Forward geocode an address query with caching."""
        cache_key = f"search:{query.strip().lower()}"
        if cache_key in GeoService._cache:
            return GeoService._cache[cache_key]

        await self._rate_limit_nominatim()
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            "q": query,
            "format": "json",
            "addressdetails": 1,
            "limit": 5,
        }
        headers = {"User-Agent": self.settings.nominatim_user_agent}

        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.get(url, params=params, headers=headers)
                if resp.status_code == 200:
                    results = []
                    for item in resp.json():
                        results.append({
                            "display_name": item.get("display_name"),
                            "latitude": float(item.get("lat")),
                            "longitude": float(item.get("lon")),
                            "address": item.get("address", {}),
                        })
                    GeoService._cache[cache_key] = results
                    return results
        except Exception:
            pass

        # Local fallback if offline or query is within configured city
        center = self._city_config.get("center", {"latitude": 30.3165, "longitude": 78.0322})
        fallback = [{
            "display_name": f"{query}, {self._city_config.get('city_name', 'City')}",
            "latitude": center["latitude"],
            "longitude": center["longitude"],
            "address": {"city": self._city_config.get("city_name")},
        }]
        return fallback

    async def reverse_geocode(self, lat: float, lon: float) -> str:
        """Reverse geocode coordinates to a human-readable address."""
        cache_key = f"rev:{round(lat, 4)}:{round(lon, 4)}"
        if cache_key in GeoService._cache:
            return GeoService._cache[cache_key]

        await self._rate_limit_nominatim()
        url = "https://nominatim.openstreetmap.org/reverse"
        params = {
            "lat": lat,
            "lon": lon,
            "format": "json",
            "addressdetails": 1,
        }
        headers = {"User-Agent": self.settings.nominatim_user_agent}

        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.get(url, params=params, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    name = data.get("display_name")
                    if name:
                        GeoService._cache[cache_key] = name
                        return name
        except Exception:
            pass

        # Fallback to ward name or default city name
        detected = self.find_ward(lat, lon)
        ward_text = f"Near {detected['name']}, " if detected else ""
        addr = f"{ward_text}{self._city_config.get('city_name', 'City')}"
        GeoService._cache[cache_key] = addr
        return addr

    def find_ward(self, lat: float, lon: float) -> dict[str, Any] | None:
        """Detect which ward a point falls into."""
        return detect_ward(lat, lon, self._wards_geojson)

    def is_within_city_boundary(self, lat: float, lon: float) -> bool:
        """Verify if coordinates fall within municipal city boundary."""
        return check_point_in_city_boundary(lat, lon, self._boundary_geojson)

    def verify_gps_and_pin(
        self,
        exif_lat: float | None,
        exif_lon: float | None,
        pin_lat: float,
        pin_lon: float,
        threshold_m: float = 300.0,
    ) -> dict[str, Any]:
        """Check for EXIF GPS vs pin discrepancy."""
        if exif_lat is None or exif_lon is None:
            return {"has_exif_gps": False, "mismatch": False, "distance_m": 0.0}

        dist = haversine_distance(exif_lat, exif_lon, pin_lat, pin_lon)
        mismatch = dist > threshold_m
        return {
            "has_exif_gps": True,
            "mismatch": mismatch,
            "distance_m": round(dist, 1),
            "threshold_m": threshold_m,
            "warning": (
                f"Photo location differs from placed pin by {round(dist)} meters (> {int(threshold_m)}m)"
                if mismatch
                else None
            ),
        }

    def get_city_config(self) -> dict[str, Any]:
        """Return city configuration, center, and ward list."""
        return {
            "city": self._city_config,
            "wards": [
                {
                    "id": w["id"],
                    "code": w["code"],
                    "name": w["name"],
                    "properties": w["properties"],
                }
                for w in self._wards_geojson
            ],
        }
