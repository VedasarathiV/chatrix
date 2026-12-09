import secrets
from urllib.parse import urlencode
import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.db.session import get_pool
from app.schemas.v1 import AuthResponse, LoginRequest, RegisterRequest, UserOut
from app.services.llm_gateway import build_key_pool

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, response: Response):
    pool = get_pool()
    email = payload.email.strip().lower()

    existing = await pool.fetchrow("SELECT id FROM users WHERE email = $1", email)
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered.")

    role_row = await pool.fetchrow("SELECT id, name FROM roles WHERE name = 'student'")
    if not role_row:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Default role missing.")

    pw_hash = hash_password(payload.password)
    async with pool.acquire() as conn:
        async with conn.transaction():
            user_row = await conn.fetchrow(
                """
                INSERT INTO users (email, password_hash, full_name, role_id)
                VALUES ($1, $2, $3, $4)
                RETURNING id::text AS id, email, full_name
                """,
                email,
                pw_hash,
                payload.full_name.strip(),
                role_row["id"],
            )
            await conn.execute(
                """
                INSERT INTO user_profiles (user_id, department, semester)
                VALUES ($1::uuid, $2, $3)
                """,
                user_row["id"],
                payload.department.strip(),
                payload.semester.strip(),
            )
            await conn.execute(
                "INSERT INTO user_preferences (user_id) VALUES ($1::uuid)",
                user_row["id"],
            )
            await conn.execute(
                "INSERT INTO audit_logs (user_id, action, resource_type, resource_id) VALUES ($1::uuid, 'register', 'user', $2)",
                user_row["id"],
                user_row["id"],
            )

    token = create_access_token(user_row["id"], user_row["email"], role_row["name"])
    response.set_cookie("chatrix_token", token, httponly=True, samesite="lax", max_age=60 * 60 * 24 * 7)
    return AuthResponse(
        access_token=token,
        user=UserOut(
            id=user_row["id"],
            email=user_row["email"],
            full_name=user_row["full_name"],
            role=role_row["name"],
        ),
    )


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest, response: Response):
    pool = get_pool()
    email = payload.email.strip().lower()
    row = await pool.fetchrow(
        """
        SELECT u.id::text AS id, u.email, u.password_hash, u.full_name, u.is_active, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.email = $1
        """,
        email,
    )
    if not row or not row["is_active"] or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    token = create_access_token(row["id"], row["email"], row["role"])
    response.set_cookie("chatrix_token", token, httponly=True, samesite="lax", max_age=60 * 60 * 24 * 7)
    return AuthResponse(
        access_token=token,
        user=UserOut(id=row["id"], email=row["email"], full_name=row["full_name"], role=row["role"]),
    )


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("chatrix_token")
    return {"ok": True}


@router.get("/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(id=user["id"], email=user["email"], full_name=user["full_name"], role=user["role"])


@router.get("/usage")
async def get_usage(user: dict = Depends(get_current_user)):
    settings = get_settings()
    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT COALESCE(request_count, 0) AS request_count, COALESCE(tokens_used, 0) AS tokens_used
        FROM user_daily_usage
        WHERE user_id = $1::uuid AND usage_date = CURRENT_DATE
        """,
        user["id"],
    )
    used = int(row["request_count"]) if row else 0
    return {
        "daily_used": used,
        "daily_limit": settings.daily_hosted_limit,
        "remaining": max(0, settings.daily_hosted_limit - used),
        "tokens_used_today": int(row["tokens_used"]) if row else 0,
        "default_pool_active": len(build_key_pool()) > 0,
    }


@router.get("/google/status")
async def google_oauth_status():
    settings = get_settings()
    direct_enabled = bool(settings.google_client_id.strip() and settings.google_client_secret.strip())
    neon_enabled = bool(settings.neon_auth_base_url.strip())
    return {
        "enabled": direct_enabled or neon_enabled,
        "mode": "direct" if direct_enabled else ("neon_auth" if neon_enabled else "disabled"),
        "neon_auth_base_url": settings.neon_auth_base_url.strip() if neon_enabled else "",
    }


class NeonExchangeRequest(BaseModel):
    token: str


@router.post("/neon-exchange", response_model=AuthResponse)
async def neon_exchange(payload: NeonExchangeRequest, response: Response):
    settings = get_settings()
    jwks_url = settings.neon_auth_jwks_url.strip()
    if not jwks_url:
        raise HTTPException(status_code=503, detail="Neon Auth JWKS is not configured.")
    try:
        jwk_client = jwt.PyJWKClient(jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(payload.token)
        claims = jwt.decode(
            payload.token,
            signing_key.key,
            algorithms=["EdDSA", "RS256", "ES256"],
            options={"verify_aud": False},
        )
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid Neon Auth token: {exc}") from exc

    email = str(claims.get("email", "")).strip().lower()
    full_name = str(claims.get("name", "") or email.split("@")[0]).strip()
    if not email:
        raise HTTPException(status_code=400, detail="Neon Auth token missing email claim.")

    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT u.id::text AS id, u.email, u.full_name, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.email = $1
        """,
        email,
    )
    if not row:
        role_row = await pool.fetchrow("SELECT id, name FROM roles WHERE name = 'student'")
        pw_hash = hash_password(secrets.token_urlsafe(32))
        async with pool.acquire() as conn:
            async with conn.transaction():
                u_row = await conn.fetchrow(
                    """
                    INSERT INTO users (email, password_hash, full_name, role_id)
                    VALUES ($1, $2, $3, $4)
                    RETURNING id::text AS id, email, full_name
                    """,
                    email,
                    pw_hash,
                    full_name,
                    role_row["id"],
                )
                await conn.execute("INSERT INTO user_profiles (user_id) VALUES ($1::uuid)", u_row["id"])
                await conn.execute("INSERT INTO user_preferences (user_id) VALUES ($1::uuid)", u_row["id"])
                user_id, role_name = u_row["id"], role_row["name"]
    else:
        user_id, role_name = row["id"], row["role"]
        full_name = row["full_name"]

    token = create_access_token(user_id, email, role_name)
    response.set_cookie("chatrix_token", token, httponly=True, samesite="lax", max_age=60 * 60 * 24 * 7)
    return AuthResponse(
        access_token=token,
        user=UserOut(id=user_id, email=email, full_name=full_name, role=role_name),
    )


@router.get("/google/login")
async def google_oauth_login(request: Request):
    settings = get_settings()
    if not settings.google_client_id.strip() or not settings.google_client_secret.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured yet (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).",
        )
    redirect_uri = settings.google_redirect_uri.strip() or str(request.url_for("google_oauth_callback"))
    params = urlencode(
        {
            "client_id": settings.google_client_id.strip(),
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "select_account",
        }
    )
    return RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{params}")


@router.get("/google/callback")
async def google_oauth_callback(code: str, request: Request):
    settings = get_settings()
    if not settings.google_client_id.strip() or not settings.google_client_secret.strip():
        raise HTTPException(status_code=503, detail="Google Sign-In is not configured.")
    redirect_uri = settings.google_redirect_uri.strip() or str(request.url_for("google_oauth_callback"))

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.google_client_id.strip(),
                "client_secret": settings.google_client_secret.strip(),
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        if token_res.status_code != 200:
            raise HTTPException(status_code=400, detail="Google OAuth token exchange failed.")
        access_token = token_res.json().get("access_token")
        info_res = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if info_res.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to fetch Google user profile.")
        profile = info_res.json()

    email = str(profile.get("email", "")).strip().lower()
    full_name = str(profile.get("name", "") or email.split("@")[0]).strip()
    if not email:
        raise HTTPException(status_code=400, detail="Google account did not return an email.")

    pool = get_pool()
    row = await pool.fetchrow(
        """
        SELECT u.id::text AS id, u.email, u.full_name, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.email = $1
        """,
        email,
    )
    if not row:
        role_row = await pool.fetchrow("SELECT id, name FROM roles WHERE name = 'student'")
        pw_hash = hash_password(secrets.token_urlsafe(32))
        async with pool.acquire() as conn:
            async with conn.transaction():
                u_row = await conn.fetchrow(
                    """
                    INSERT INTO users (email, password_hash, full_name, role_id)
                    VALUES ($1, $2, $3, $4)
                    RETURNING id::text AS id, email, full_name
                    """,
                    email,
                    pw_hash,
                    full_name,
                    role_row["id"],
                )
                await conn.execute("INSERT INTO user_profiles (user_id) VALUES ($1::uuid)", u_row["id"])
                await conn.execute("INSERT INTO user_preferences (user_id) VALUES ($1::uuid)", u_row["id"])
                user_id, role_name = u_row["id"], role_row["name"]
    else:
        user_id, role_name = row["id"], row["role"]

    jwt_token = create_access_token(user_id, email, role_name)
    frontend = settings.frontend_url.rstrip("/")
    return RedirectResponse(f"{frontend}/chat#token={jwt_token}")

