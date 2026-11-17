"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1.routers.admin import router as admin_router
from app.api.v1.routers.auth import router as auth_router
from app.api.v1.routers.complaints import router as complaints_router
from app.api.v1.routers.files import router as files_router
from app.api.v1.routers.geo import router as geo_router
from app.api.v1.routers.health import router as health_router
from app.api.v1.routers.officer import router as officer_router
from app.api.v1.routers.triage import router as triage_router
from app.api.v1.routers.users import router as users_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(files_router)
api_v1_router.include_router(geo_router)
api_v1_router.include_router(complaints_router)
api_v1_router.include_router(triage_router)
api_v1_router.include_router(officer_router)
api_v1_router.include_router(admin_router)
