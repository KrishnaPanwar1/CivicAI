"""Authentication routes: login, register, refresh, me."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.api.dependencies import DbSession, RequireAuthenticated
from app.schemas.auth import GoogleAuthRequest, LoginRequest, RefreshRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    """Authenticate with email and password, receive JWT tokens."""
    service = AuthService(db)
    user = await service.authenticate(body.email, body.password)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    tokens = service.create_tokens(user)
    return TokenResponse(**tokens)


@router.post("/google", response_model=TokenResponse)
async def google_auth(body: GoogleAuthRequest, db: DbSession) -> TokenResponse:
    """Authenticate or register a citizen via Google OAuth."""
    service = AuthService(db)
    user = await service.authenticate_or_register_google(
        email=body.email,
        full_name=body.full_name,
        avatar_url=body.avatar_url,
    )
    tokens = service.create_tokens(user)
    return TokenResponse(**tokens)


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(body: RegisterRequest, db: DbSession) -> TokenResponse:
    """Register a new citizen account and return JWT tokens."""
    service = AuthService(db)

    try:
        user = await service.register_citizen(
            email=body.email,
            password=body.password,
            full_name=body.full_name,
            phone=body.phone,
            preferred_language=body.preferred_language,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(e),
        )

    tokens = service.create_tokens(user)
    return TokenResponse(**tokens)


@router.post("/google", response_model=TokenResponse)
async def google_auth(body: GoogleAuthRequest, db: DbSession) -> TokenResponse:
    """Authenticate or register a citizen via Google OAuth."""
    service = AuthService(db)
    user = await service.authenticate_or_register_google(
        email=body.email,
        full_name=body.full_name,
        avatar_url=body.avatar_url,
    )
    tokens = service.create_tokens(user)
    return TokenResponse(**tokens)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(body: RefreshRequest, db: DbSession) -> TokenResponse:
    """Exchange a valid refresh token for a new token pair."""
    service = AuthService(db)
    tokens = await service.refresh_tokens(body.refresh_token)

    if tokens is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    return TokenResponse(**tokens)


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(user: RequireAuthenticated) -> UserResponse:
    """Get the current authenticated user's profile."""
    return UserResponse.model_validate(user)
