"""
SafeVision FastAPI — Centralized Authentication & Authorization Module

Provides:
  - Firebase Admin SDK token verification (with full signature validation)
  - Internal API key verification for pipeline service-to-service calls
  - FastAPI dependency functions for role-based access control
"""

import os
import secrets
from typing import Optional
from fastapi import Header, HTTPException, Query, Depends
from logger import security_logger

# ---------------------------------------------------------------------------
# Firebase Admin SDK Initialization
# ---------------------------------------------------------------------------
_firebase_app = None

def _init_firebase():
    """Initialize Firebase Admin SDK. Called once on first use."""
    global _firebase_app
    if _firebase_app is not None:
        return

    try:
        import firebase_admin
        from firebase_admin import credentials
        import json

        env_cert = os.environ.get("FIREBASE_SERVICE_ACCOUNT")
        if env_cert:
            cred_dict = json.loads(env_cert)
            cred = credentials.Certificate(cred_dict)
            _firebase_app = firebase_admin.initialize_app(cred)
            security_logger.info("Firebase Admin initialized with FIREBASE_SERVICE_ACCOUNT environment variable.")
            return

        cred_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
        if not cred_path:
            raise ValueError("FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS environment variable is not set. Firebase Admin requires a service account JSON.")
        if not os.path.exists(cred_path):
            raise FileNotFoundError(f"Firebase service account file not found at: {cred_path}")
            
        cred = credentials.Certificate(cred_path)
        _firebase_app = firebase_admin.initialize_app(cred)
        security_logger.info("Firebase Admin initialized with service account credentials.")
    except ImportError:
        raise RuntimeError("firebase-admin package is not installed. Please install it to use Firebase Auth.")


def verify_firebase_token(token: str) -> dict:
    """
    Verify a Firebase ID token and return the decoded claims.
    
    Returns dict with at minimum: { "uid": str }
    Raises HTTPException(401) on failure.
    """
    _init_firebase()

    try:
        from firebase_admin import auth
        decoded = auth.verify_id_token(token, check_revoked=True, clock_skew_seconds=60)
        return {
            "uid": decoded.get("uid") or decoded.get("user_id") or decoded.get("sub"),
            "email": decoded.get("email"),
            "claims": decoded
        }
    except Exception as e:
        error_msg = str(e)
        if "expired" in error_msg.lower():
            raise HTTPException(status_code=401, detail="Token expired. Please sign in again.")
        elif "revoked" in error_msg.lower():
            raise HTTPException(status_code=401, detail="Token has been revoked. Please sign in again.")
        else:
            security_logger.error(f"Failed to verify Firebase token: {error_msg}")
            raise HTTPException(status_code=401, detail="Invalid authentication token.")



# ---------------------------------------------------------------------------
# Internal API Key Verification (for AI Pipeline <-> FastAPI)
# ---------------------------------------------------------------------------

def _get_pipeline_api_key() -> str:
    """Get the pipeline API key from environment, or generate one for development."""
    key = os.environ.get("PIPELINE_API_KEY")
    if not key:
        # Generate a development key and print it for the pipeline to use
        key = secrets.token_hex(32)
        os.environ["PIPELINE_API_KEY"] = key
        security_logger.info(f"Generated development PIPELINE_API_KEY: {key}")
        security_logger.info("Set this in your AI pipeline's environment to authenticate.")
    return key


def verify_api_key(
    authorization: str = Header(None),
    x_api_key: str = Header(None, alias="X-API-Key"),
    api_key: str = Query(None, alias="api_key")
) -> str:
    """
    Verify internal API key for service-to-service communication.
    Accepts the key via:
      - Authorization: Bearer <key>
      - X-API-Key: <key>
      - ?api_key=<key> (for WebSocket connections)
    
    Returns the validated key.
    Raises HTTPException(401) if invalid.
    """
    expected = _get_pipeline_api_key()
    
    # Try Authorization header
    provided = None
    if authorization and authorization.startswith("Bearer "):
        provided = authorization.split("Bearer ", 1)[1]
    # Try X-API-Key header
    elif x_api_key:
        provided = x_api_key
    # Try query parameter (for WebSocket)
    elif api_key:
        provided = api_key

    if not provided:
        raise HTTPException(status_code=401, detail="Missing API key. Provide via Authorization, X-API-Key header, or api_key query parameter.")
    
    if not secrets.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Invalid API key.")
    
    return provided

# ---------------------------------------------------------------------------
# FastAPI Dependency Functions
# ---------------------------------------------------------------------------

# Initialize Firebase Admin on import to fail fast if config is missing
try:
    _init_firebase()
except Exception as e:
    security_logger.error(f"Failed to initialize Firebase Admin SDK: {e}")
    # Don't fail the whole app startup, just print the warning, 
    # but the endpoints will fail when verify_firebase_token is called.

async def get_firebase_user(authorization: str = Header(None)) -> dict:
    """
    FastAPI dependency: Extract and verify Firebase token from Authorization header.
    Returns token claims dict including 'uid' and 'email'.
    """
    if not authorization or not authorization.startswith("Bearer "):
        security_logger.warning(f"Missing or invalid authorization header. Header value: {authorization}")
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header.")
    
    token = authorization.split("Bearer ", 1)[1]
    # Verify the token without checking DB
    token_data = verify_firebase_token(token)
    return token_data

async def get_current_user(token_data: dict = Depends(get_firebase_user)) -> dict:
    """
    FastAPI dependency: Extracts Firebase token, verifies it, and fetches the full 
    Supabase user profile from the database.
    Returns user info dict: { "uid", "email", "role", "station_id", "name", "id" }
    """
    uid = token_data["uid"]
    
    # Fetch user profile from Supabase
    from supabase_client import supabase
    try:
        user_resp = supabase.table("users").select("*").eq("firebase_uid", uid).maybe_single().execute()
        user_data = getattr(user_resp, "data", None) if user_resp else None
    except Exception as e:
        security_logger.error(f"Database error fetching user {uid}: {e}")
        raise HTTPException(status_code=500, detail="Failed to verify user profile.")
    
    if not user_data:
        raise HTTPException(status_code=403, detail="User account not found in database.")
    
    # Security Check: Enforce Police Station Approval Status
    if user_data.get("role") == "police" and user_data.get("station_id"):
        try:
            station_resp = supabase.table("police_stations").select("approval_status").eq("id", user_data["station_id"]).maybe_single().execute()
            station_data = getattr(station_resp, "data", None) if station_resp else None
            
            if station_data:
                approval_status = station_data.get("approval_status")
                if approval_status == "pending":
                    raise HTTPException(status_code=403, detail="Waiting for Admin Approval")
                elif approval_status == "rejected":
                    raise HTTPException(status_code=403, detail="Registration Rejected. Please contact admin.")
        except HTTPException:
            raise
        except Exception as e:
            security_logger.error(f"Database error fetching station {user_data['station_id']}: {e}")
            raise HTTPException(status_code=500, detail="Failed to verify station approval status.")

    # Check if the user account itself is suspended
    if user_data.get("status") == "suspended":
        raise HTTPException(status_code=403, detail="Account suspended. Please contact admin.")
    
    # Return a combined profile with database info and Firebase fallback info
    return {
        "uid": uid,
        "email": token_data.get("email") or user_data.get("email"),
        "role": user_data.get("role"),
        "station_id": user_data.get("station_id"),
        "name": user_data.get("name"),
        "id": user_data.get("id"),  # Supabase internal UUID
        "db_profile": user_data
    }


def require_role(*allowed_roles: str):
    """
    Factory: returns a FastAPI dependency that checks the user has one of the allowed roles.
    
    Usage:
        @app.post("/admin-only", dependencies=[Depends(require_role("admin"))])
        async def admin_endpoint(): ...
        
    Or to get user data:
        async def endpoint(user = Depends(require_role("admin", "police"))):
            # do something with user["uid"]
            pass
    """
    async def _check_role(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403, 
                detail=f"Insufficient permissions. Required role: {', '.join(allowed_roles)}"
            )
        status = user.get("db_profile", {}).get("status", "active")
        if status != "active":
            raise HTTPException(status_code=403, detail="Account is not active.")
        return user
    return _check_role
