"""Geographic and location service endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from app.services.geo_service import GeoService

router = APIRouter(prefix="/geo", tags=["geo"])


class GPSVerifyRequest(BaseModel):
    exif_latitude: float | None = None
    exif_longitude: float | None = None
    pin_latitude: float = Field(ge=-90, le=90)
    pin_longitude: float = Field(ge=-180, le=180)
    threshold_m: float = 300.0


@router.get("/search")
async def search_address(q: str = Query(min_length=2)) -> list[dict]:
    """Search address using cached Nominatim geocoder."""
    geo_service = GeoService()
    return await geo_service.search_address(q)


@router.get("/reverse")
async def reverse_geocode(
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
) -> dict:
    """Reverse geocode coordinates into a readable address and ward."""
    geo_service = GeoService()
    address = await geo_service.reverse_geocode(lat, lon)
    ward = geo_service.find_ward(lat, lon)
    in_city = geo_service.is_within_city_boundary(lat, lon)

    return {
        "address": address,
        "ward": ward,
        "is_within_city_boundary": in_city,
        "warning": None if in_city else "Selected location appears outside municipal boundary.",
    }


@router.get("/city-config")
async def get_city_config() -> dict:
    """Return city profile, boundary, center coords, and wards."""
    geo_service = GeoService()
    return geo_service.get_city_config()


@router.post("/verify-gps")
async def verify_gps(body: GPSVerifyRequest) -> dict:
    """Check distance between EXIF GPS and user's placed pin."""
    geo_service = GeoService()
    return geo_service.verify_gps_and_pin(
        body.exif_latitude,
        body.exif_longitude,
        body.pin_latitude,
        body.pin_longitude,
        body.threshold_m,
    )
