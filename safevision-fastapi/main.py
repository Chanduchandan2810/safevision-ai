import traceback
from uuid import uuid4
import sys
import os
import json
import base64
import time
from datetime import datetime
import asyncio

import cv2
import httpx
import numpy as np
from fastapi import Response, BackgroundTasks, Depends, FastAPI, File, Form, UploadFile, Header, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from realtime_manager import realtime_db_manager

# Add the pipeline directory to sys.path so we can import the shared AI core
def _resolve_pipeline_dir() -> str:
    checked_paths = []
    
    # Priority 1: PIPELINE_DIR environment variable
    env_dir = os.environ.get("PIPELINE_DIR")
    if env_dir:
        checked_paths.append(f"PIPELINE_DIR env var: {env_dir}")
        if os.path.exists(env_dir):
            return env_dir

    # Priority 2: Sibling missing-person-system directory (Docker / Monorepo structure)
    sibling_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "missing-person-system"))
    checked_paths.append(f"Sibling directory: {sibling_dir}")
    if os.path.exists(sibling_dir):
        return sibling_dir

    # Priority 3: Hardcoded Windows fallback
    if os.name == 'nt':
        win_dir = r"C:\missing-person-system"
        checked_paths.append(f"Windows fallback: {win_dir}")
        if os.path.exists(win_dir):
            return win_dir

    # Priority 4: Fail with clear exception
    raise RuntimeError(
        "Could not find missing-person-system directory.\n"
        "Checked paths:\n" + "\n".join([f" - {p}" for p in checked_paths])
    )

pipeline_dir = _resolve_pipeline_dir()

if pipeline_dir not in sys.path:
    sys.path.append(pipeline_dir)

from face_pipeline import FacePipeline
from faiss_manager import FAISSManager
from faiss_search import FaceSearchEngine
from config import SYNC_SERVER_URL

from models import (
    HealthResponse,
    RegisterPersonRequest,
    SyncResponse,
    UpdatePersonFullRequest,
    RetryEmbeddingRequest,
    CameraSyncRequest,
    HeartbeatRequest,
    SystemHealthResponse,
    ResolvePersonRequest,
    AuthProfileRequest,
    StationStatusUpdate
)
from supabase_client import supabase
from auth import get_current_user, get_firebase_user, require_role, verify_api_key
import upload
from services import missing_persons_service

# ---------------------------------------------------------------------------
# Global state
# ---------------------------------------------------------------------------
faiss_ready: bool = False
person_id_to_name: dict = {}
ai_heartbeat: dict = {}

# ---------------------------------------------------------------------------
# Helper – generate & store embeddings for a person (Runs in Background)
# ---------------------------------------------------------------------------
def _background_generate_embeddings(person_id: str, full_name: str, images: list[str], target_image_urls: list[str] | None = None):
    """Background task to generate embeddings and update DB status."""
    import datetime
    global person_id_to_name
    
    # Track metrics
    try:
        supabase.table("missing_persons").update({
            "embedding_status": "processing",
            "embedding_updated_at": datetime.datetime.utcnow().isoformat()
        }).eq("id", person_id).execute()
    except Exception as e:
        print(f"Failed to update status to processing for {person_id}: {e}")
    
    if not images:
        _fail_embedding(person_id, "No images provided.", full_name)
        return

    # Fetch existing results to preserve others when retrying a single image
    existing_results = {}
    try:
        resp = supabase.table("missing_persons").select("image_embedding_results").eq("id", person_id).maybe_single().execute()
        if resp.data and resp.data.get("image_embedding_results"):
            existing_results = resp.data.get("image_embedding_results")
    except Exception as e:
        print(f"Error fetching existing results: {e}")

    images_to_process = target_image_urls if target_image_urls else images

    for url in images_to_process:
        iso_time = datetime.datetime.utcnow().isoformat()
        try:
            resp = httpx.get(url, timeout=30, follow_redirects=True)
            resp.raise_for_status()
            embedding = FacePipeline.get_instance().get_embedding_from_bytes(resp.content).tolist()
            
            # Check if person still exists to prevent FK violation
            try:
                check_resp = supabase.table("missing_persons").select("id").eq("id", person_id).maybe_single().execute()
                if not check_resp.data:
                    print(f"Person deleted before embedding completed. Skipping.")
                    return
            except Exception as e:
                print(f"Error checking person existence before embedding: {e}")

            ins_resp = supabase.table("person_embeddings").insert({
                "person_id": person_id,
                "embedding_vector": embedding,
                "source_image_url": url,
                "model_name": "buffalo_s",
            }).select("id").execute()
            
            emb_id = ins_resp.data[0]["id"] if ins_resp.data else "unknown"
            
            existing_results[url] = {
                "status": "completed",
                "embedding_id": emb_id,
                "processed_at": iso_time
            }
            
            # Update Local FAISS (FastAPI process)
            try:
                FAISSManager.get_instance().add_embedding(
                    person_id=person_id,
                    embedding_id=emb_id,
                    embedding=embedding,
                    person_name=full_name,
                    save_to_disk=True
                )
            except Exception as e:
                print(f"[FAISS] Failed to update local index: {e}")

            # Notify AI Pipeline (Camera process) to update its memory without writing to disk
            try:
                import requests
                sync_payload = {
                    "person_id": person_id,
                    "embedding_id": emb_id,
                    "embedding": embedding,
                    "person_name": full_name
                }
                sync_r = requests.post(f"{SYNC_SERVER_URL}/add_embedding", json=sync_payload, timeout=2)
                if sync_r.status_code == 200:
                    print(f"[SYNC] Pipeline acknowledged embedding {emb_id}")
                else:
                    print(f"[SYNC] Pipeline responded with {sync_r.status_code}. Will be synchronized during startup recovery.")
            except Exception as e:
                print(f"[SYNC] Pipeline unavailable ({e}). Embedding stored in Supabase. Will be synchronized during startup recovery.")

        except httpx.HTTPError as exc:
            print(f"HTTP Error processing image {url}: {exc}")
            existing_results[url] = { "status": "failed", "error": "Image download failed.", "processed_at": iso_time }
        except ValueError as ve:
            print(f"Validation Error processing image {url}: {ve}")
            existing_results[url] = { "status": "failed", "error": str(ve), "processed_at": iso_time }
        except Exception as exc:
            print(f"Unknown Error processing image {url}: {exc}")
            existing_results[url] = { "status": "failed", "error": "Model could not generate embedding.", "processed_at": iso_time }

    # Calculate overall status
    statuses = [res.get("status") for url, res in existing_results.items() if url in images]
    
    if len(statuses) == 0:
        overall_status = "Attention Required"
    elif all(s == "completed" for s in statuses):
        overall_status = "Fully Ready"
    elif any(s == "completed" for s in statuses):
        overall_status = "Partially Ready"
    else:
        overall_status = "Attention Required"

    try:
        supabase.table("missing_persons").update({
            "embedding_status": overall_status,
            "embedding_error": None,
            "image_embedding_results": existing_results,
            "embedding_updated_at": datetime.datetime.utcnow().isoformat()
        }).eq("id", person_id).execute()
        
        if overall_status in ["Fully Ready", "Partially Ready"]:
            supabase.table("notifications").insert({
                "title": f"AI Processing: {overall_status}",
                "message": f"{full_name} is now searchable by the camera network.",
                "type": "system",
                "target_role": "police",
                "is_read": False
            }).execute()
            person_id_to_name[person_id] = full_name
        else:
            supabase.table("notifications").insert({
                "title": "AI Processing Failed",
                "message": f"Attention required for {full_name}. No valid faces found.",
                "type": "system",
                "target_role": "police",
                "is_read": False
            }).execute()
    except Exception as e:
        print(f"Failed to finalize success status for {person_id}: {e}")

def _fail_embedding(person_id: str, reason: str, full_name: str = "Unknown Person"):
    import datetime
    try:
        supabase.table("missing_persons").update({
            "embedding_status": "Attention Required",
            "embedding_error": reason,
            "embedding_updated_at": datetime.datetime.utcnow().isoformat()
        }).eq("id", person_id).execute()
        
        supabase.table("notifications").insert({
            "title": "AI Processing Failed",
            "message": f"Failed for {full_name}: {reason}",
            "type": "system",
            "target_role": "police",
            "is_read": False
        }).execute()
    except Exception as e:
        print(f"Failed to update error status for {person_id}: {e}")


# ---------------------------------------------------------------------------
# Sync logic (shared between /sync and startup)
# ---------------------------------------------------------------------------
def _run_sync() -> SyncResponse:
    global faiss_ready, person_id_to_name

    errors: list[str] = []
    synced = 0
    removed = 0

    try:
        # 1. All missing persons with status='missing'
        missing_resp = (
            supabase.table("missing_persons")
            .select("id, full_name, images")
            .eq("status", "missing")
            .execute()
        )
        missing_persons = missing_resp.data or []
        missing_ids = {p["id"] for p in missing_persons}

        # 2. All existing embeddings
        emb_resp = (
            supabase.table("person_embeddings").select("person_id").execute()
        )
        existing_embeddings = emb_resp.data or []
        embedded_ids = {e["person_id"] for e in existing_embeddings}

        # 3. Generate embeddings for persons that don't have any yet
        for person in missing_persons:
            pid = person["id"]
            if pid not in embedded_ids:
                try:
                    images = person.get("images") or []
                    # We just run synchronously for the initial startup sync
                    # But using our new logic we should simulate the background task logic
                    # To keep it simple, skip startup sync modifications for now or just call it directly.
                    _background_generate_embeddings(pid, person.get("full_name", ""), images)
                    synced += 1
                except Exception as exc:
                    msg = f"Error syncing person {pid}: {exc}"
                    print(msg)
                    errors.append(msg)

        # 4. Remove embeddings for persons no longer in missing list
        orphan_ids = embedded_ids - missing_ids
        for oid in orphan_ids:
            try:
                supabase.table("person_embeddings").delete().eq(
                    "person_id", oid
                ).execute()
                removed += 1
            except Exception as exc:
                msg = f"Error removing embeddings for {oid}: {exc}"
                print(msg)
                errors.append(msg)

        # 5. Rebuild cache
        person_id_to_name = {p["id"]: p["full_name"] for p in missing_persons}

        # 6. Mark ready
        faiss_ready = True

    except Exception as exc:
        msg = f"Sync error: {exc}"
        print(msg)
        traceback.print_exc()
        errors.append(msg)

    return SyncResponse(synced=synced, removed=removed, errors=errors)


from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from fastapi import Request
from limiter import limiter, user_key_func, pipeline_key_func

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(title="SafeVision FastAPI")

from routers import alerts, notifications, timeline, realtime, reports
app.include_router(reports.router)
app.include_router(alerts.router)
app.include_router(notifications.router)
app.include_router(timeline.router)
app.include_router(realtime.router)

# Rate Limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.environ.get("FRONTEND_URL", "http://localhost:3000"),
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://safevision-ai-beta.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)

START_TIME = time.time()

# ---------------------------------------------------------------------------
# Authentication & Profile (Firebase -> FastAPI -> Supabase)
# ---------------------------------------------------------------------------

@app.get("/api/v1/auth/me")
async def get_my_profile(user: dict = Depends(get_current_user)):
    """
    Returns the authenticated user's profile from the Supabase database.
    This replaces direct Supabase REST calls from the frontend for auth.
    """
    # get_current_user already fetches the profile from Supabase
    db_profile = user.get("db_profile", {})
    if not db_profile:
        raise HTTPException(status_code=404, detail="Database profile not found.")
    return db_profile

@app.post("/api/v1/auth/profile")
async def create_my_profile(payload: AuthProfileRequest, token_data: dict = Depends(get_firebase_user)):
    """
    Auto-provisions a user profile in Supabase if it doesn't exist.
    """
    uid = token_data["uid"]
    
    # 1. Check if user already exists
    try:
        user_resp = supabase.table("users").select("*").eq("firebase_uid", uid).maybe_single().execute()
        user_data = getattr(user_resp, "data", None) if user_resp else None
        if user_data:
            return user_data
    except Exception as e:
        print(f"[AUTH ERROR] Checking existing profile failed: {e}")
        raise HTTPException(status_code=500, detail="Database error while checking profile.")

    # 2. Insert new profile
    print(f"[AUTH] Auto-creating Supabase profile for: {payload.email}")
    try:
        insert_data = {
            "firebase_uid": uid,
            "name": payload.name,
            "email": payload.email,
            "role": payload.role,
            "station_id": str(payload.station_id) if payload.station_id else None,
            "status": "active"
        }
        insert_resp = supabase.table("users").insert(insert_data).execute()
        if not insert_resp.data:
            raise HTTPException(status_code=500, detail="Failed to create profile. No data returned.")
        return insert_resp.data[0]
    except HTTPException:
        raise
    except Exception as e:
        print(f"[AUTH ERROR] Failed to create database profile: {e}")
        raise HTTPException(status_code=500, detail="Database profile creation failed.")


# ---------------------------------------------------------------------------
# ROOT & PIPELINE DASHBOARD ENDPOINTS
# ---------------------------------------------------------------------------
@app.get("/")
async def root():
    return {
        "service": "SafeVision FastAPI",
        "status": "online",
        "docs": "/docs",
        "health": "/health"
    }

@app.post("/api/v1/system/heartbeat")
async def heartbeat(data: HeartbeatRequest, _key: str = Depends(verify_api_key)):
    global ai_heartbeat
    ai_heartbeat = data.dict()
    return {"status": "ok"}

@app.get("/api/v1/system/health", response_model=SystemHealthResponse)
async def system_health():
    global ai_heartbeat
    
    # Calculate AI online status
    ai_online = False
    if ai_heartbeat and "last_seen" in ai_heartbeat:
        try:
            # Parse ISO 8601 string to datetime
            last_seen = datetime.fromisoformat(ai_heartbeat["last_seen"].replace('Z', '+00:00'))
            # Check if heartbeat is within the last 10 seconds
            if (datetime.now(last_seen.tzinfo) - last_seen).total_seconds() < 10:
                ai_online = True
        except Exception:
            pass

    return SystemHealthResponse(
        ai_online=ai_online,
        pipeline_online=ai_heartbeat.get("pipeline_online", False),
        active_cameras=ai_heartbeat.get("active_cameras", 0),
        processing_fps=ai_heartbeat.get("processing_fps", 0.0),
        faiss_vector_count=ai_heartbeat.get("faiss_vector_count", 0),
        device=ai_heartbeat.get("device", "N/A"),
        uptime=ai_heartbeat.get("uptime", 0.0),
        last_seen=ai_heartbeat.get("last_seen", "")
    )


@app.get("/api/pipeline/health")
async def pipeline_health():
    engine = FaceSearchEngine.get_instance()
    
    count = 0
    faiss_ready = False
    
    if engine:
        count = getattr(engine, 'total', 0)
        manager = getattr(engine, 'manager', None)
        if manager:
            faiss_ready = getattr(manager, 'index', None) is not None
        
    return {
        "status": "online",
        "ai_loaded": True,
        "faiss_ready": faiss_ready,
        "embeddings_count": count
    }

@app.get("/api/pipeline/status")
async def pipeline_status():
    engine = FaceSearchEngine.get_instance()
    
    count = 0
    faiss_ready = False
    
    if engine:
        count = getattr(engine, 'total', 0)
        manager = getattr(engine, 'manager', None)
        if manager:
            faiss_ready = getattr(manager, 'index', None) is not None
        
    return {
        "status": "online",
        "fastapi": "running",
        "face_engine": "ready",
        "faiss": "ready" if faiss_ready else "not_initialized",
        "total_embeddings": count,
        "uptime_seconds": int(time.time() - START_TIME)
    }


# ---------------------------------------------------------------------------
# Background Cleanup Task
# ---------------------------------------------------------------------------
from datetime import datetime, timedelta, timezone

async def cleanup_review_needed_reports_task():
    while True:
        try:
            await asyncio.sleep(60)
            
            # Find expired review_needed_reports
            now_str = datetime.now(timezone.utc).isoformat()
            resp = supabase.table("review_needed_reports") \
                .select("id, image_url, analysis_results") \
                .lt("expires_at", now_str) \
                .execute()
                
            records = resp.data
            if records:
                print(f"[CLEANUP] Found {len(records)} expired review_needed_reports to delete")
                for rec in records:
                    paths_to_remove = []
                    
                    # 1. Collect main image url
                    image_url = rec.get("image_url")
                    bucket_marker = '/storage/v1/object/public/report-images/'
                    
                    if image_url and bucket_marker in image_url:
                        parts = image_url.split(bucket_marker)
                        if len(parts) == 2:
                            paths_to_remove.append(parts[1].split("?")[0])
                            
                    # 2. Collect any other images in analysis_results if present
                    analysis_results = rec.get("analysis_results") or {}
                    for img in analysis_results.get("all_images", []):
                        img_url = img.get("url")
                        if img_url and bucket_marker in img_url:
                            parts = img_url.split(bucket_marker)
                            if len(parts) == 2:
                                paths_to_remove.append(parts[1].split("?")[0])
                    
                    # 3. Delete from storage
                    if paths_to_remove:
                        try:
                            supabase.storage.from_("report-images").remove(paths_to_remove)
                            print(f"[CLEANUP] Deleted {len(paths_to_remove)} images from storage")
                        except Exception as e:
                            print(f"[CLEANUP ERROR] Failed to delete images from storage: {e}")
                            
                    # 4. Delete the row
                    supabase.table("review_needed_reports").delete().eq("id", rec["id"]).execute()
                    print(f"[CLEANUP] Deleted expired review_needed_reports row {rec['id']}")
                        
        except Exception as e:
            print(f"[CLEANUP ERROR] {e}")


async def mediamtx_watchdog_task():
    """
    Periodically checks and synchronizes MediaMTX paths.
    This ensures that if MediaMTX is restarted, streams are recovered automatically
    without requiring a FastAPI restart.
    """
    import mediamtx_service
    while True:
        try:
            await asyncio.sleep(30)
            resp = supabase.table("cameras").select("*").execute()
            db_cameras = resp.data or []
            if db_cameras:
                await mediamtx_service.sync_all_cameras(db_cameras)
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[MediaMTX Watchdog] Error syncing cameras: {e}")

# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------
def validate_environment():
    """Validates that all critical components are configured correctly before starting."""
    print("[STARTUP] Validating environment...")
    
    # 1. Pipeline Directory (Already validated at module load, but confirming here)
    if not pipeline_dir or not os.path.exists(pipeline_dir):
        raise RuntimeError("FATAL: pipeline_dir is not valid.")
        
    # 2. Firebase Credentials
    from auth import _init_firebase
    _init_firebase()
    print("[STARTUP] Firebase config validated.")
    
    # 3. Supabase Configuration
    from supabase_client import supabase, SUPABASE_URL
    if not supabase or not SUPABASE_URL:
        raise ValueError("FATAL: Supabase configuration is missing or invalid.")
    print("[STARTUP] Supabase config validated.")

@app.on_event("startup")
async def startup_sync():
    validate_environment()
    print("Starting initial sync...")
    _run_sync()
    
    # Start the background cleanup task for expired review_needed_reports
    asyncio.create_task(cleanup_review_needed_reports_task())
    
    # Start the MediaMTX watchdog task to recover cameras upon restart
    asyncio.create_task(mediamtx_watchdog_task())
    
    # Initialize Local FAISS Manager
    print("Rebuilding Local FAISS...")
    try:
        resp = supabase.table("person_embeddings").select("person_id, id, embedding_vector").execute()
        embeddings = resp.data or []
        entries = []
        for e in embeddings:
            pid = e.get("person_id")
            name = person_id_to_name.get(pid, "Unknown")
            entries.append({
                "person_id": pid,
                "embedding_id": e.get("id"),
                "embedding_vector": e.get("embedding_vector"),
                "person_name": name
            })
        FAISSManager.get_instance().build_from_entries(entries, save_to_disk=True)
        print(f"Local FAISS rebuilt with {len(entries)} embeddings.")
    except Exception as exc:
        print(f"Error rebuilding local FAISS: {exc}")

    print("Sync complete. FAISS ready.")

    # Synchronize MediaMTX Cameras
    print("Syncing cameras with MediaMTX...")
    try:
        resp = supabase.table("cameras").select("*").execute()
        db_cameras = resp.data or []
        import mediamtx_service
        await mediamtx_service.sync_all_cameras(db_cameras)
        print(f"MediaMTX sync complete for {len(db_cameras)} cameras.")
    except Exception as exc:
        print(f"Error syncing MediaMTX cameras: {exc}")


# ---------------------------------------------------------------------------
# POST /register-person
# ---------------------------------------------------------------------------

@app.post("/register-person")
@limiter.limit("5/minute", key_func=user_key_func)
async def register_person(request: Request, body: RegisterPersonRequest, background_tasks: BackgroundTasks, user: dict = Depends(require_role("police", "admin"))):
    try:
        return await missing_persons_service.svc_start_embedding_for_person(
            str(body.person_id), supabase, background_tasks, _background_generate_embeddings
        )
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in register-person: {exc}")
        return {"status": "error", "detail": str(exc)}

# ---------------------------------------------------------------------------
# POST /api/v1/missing-persons (New REST Endpoint)
# ---------------------------------------------------------------------------
from models import MissingPersonCreateRequest

@app.post("/api/v1/missing-persons")
@limiter.limit("5/minute", key_func=user_key_func)
async def create_missing_person(
    request: Request, 
    body: MissingPersonCreateRequest, 
    background_tasks: BackgroundTasks, 
    user: dict = Depends(require_role("police", "admin"))
):
    try:
        payload = body.model_dump(mode="json", exclude_unset=True)
        person = await missing_persons_service.svc_create_missing_person(
            payload, supabase, background_tasks, _background_generate_embeddings
        )
        return {"status": "success", "data": person}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in /api/v1/missing-persons: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))

@app.get("/api/v1/missing-persons")
async def get_missing_persons(user: dict = Depends(require_role("police", "admin"))):
    try:
        resp = supabase.table("missing_persons").select("*").execute()
        return {"status": "success", "data": resp.data}
    except Exception as exc:
        print(f"Error fetching missing persons: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))

@app.get("/api/v1/missing-persons/{person_id}")
async def get_missing_person(person_id: str, user: dict = Depends(require_role("police", "admin"))):
    try:
        resp = supabase.table("missing_persons").select("*").eq("id", person_id).maybe_single().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Person not found")
        return {"status": "success", "data": resp.data}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error fetching missing person {person_id}: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# POST /retry-embedding/{person_id}
# ---------------------------------------------------------------------------
@app.post("/retry-embedding/{person_id}")
async def retry_embedding(person_id: str, background_tasks: BackgroundTasks, body: RetryEmbeddingRequest = None, user: dict = Depends(require_role("police", "admin"))):
    target_image_url = body.image_url if body else None
    
    if target_image_url:
        try:
            resp = supabase.table("person_embeddings").select("id").eq("person_id", person_id).eq("source_image_url", target_image_url).execute()
            if resp.data:
                emb_id = resp.data[0]["id"]
                supabase.table("person_embeddings").delete().eq("id", emb_id).execute()
                
                # Update local FAISS
                try:
                    FAISSManager.get_instance().remove_embedding(emb_id, save_to_disk=True)
                except Exception as e:
                    print(f"[FAISS] Failed to update local index: {e}")

                # Notify pipeline
                try:
                    import requests
                    sync_r = requests.post(f"{SYNC_SERVER_URL}/remove_embedding", json={"embedding_id": emb_id}, timeout=2)
                    if sync_r.status_code == 200:
                        print(f"[SYNC] Pipeline acknowledged removal of embedding {emb_id}")
                    else:
                        print(f"[SYNC] Pipeline responded with {sync_r.status_code}. Will be synchronized during startup recovery.")
                except Exception as e:
                    print(f"[SYNC] Pipeline unavailable ({e}). Will be synchronized during startup recovery.")
        except Exception as exc:
            print(f"Error deleting old embedding for {target_image_url}: {exc}")
    else:
        try:
            supabase.table("person_embeddings").delete().eq("person_id", person_id).execute()
            
            # Update local FAISS
            try:
                FAISSManager.get_instance().remove_person(person_id, save_to_disk=True)
            except Exception as e:
                print(f"[FAISS] Failed to update local index: {e}")

            # Notify pipeline
            try:
                import requests
                sync_r = requests.post(f"{SYNC_SERVER_URL}/remove_person", json={"person_id": person_id}, timeout=2)
                if sync_r.status_code == 200:
                    print(f"[SYNC] Pipeline acknowledged removal of person {person_id}")
                else:
                    print(f"[SYNC] Pipeline responded with {sync_r.status_code}. Will be synchronized during startup recovery.")
            except Exception as e:
                print(f"[SYNC] Pipeline unavailable ({e}). Will be synchronized during startup recovery.")
        except Exception as exc:
            print(f"Error deleting old embeddings: {exc}")

    try:
        resp = supabase.table("missing_persons").select("id, full_name, images").eq("id", person_id).maybe_single().execute()
        person = resp.data
    except Exception as exc:
        return {"status": "error", "detail": str(exc)}

    if not person:
        return {"status": "error", "detail": "Person not found"}, 404

    images = person.get("images") or []
    full_name = person.get("full_name", "")

    try:
        supabase.rpc('increment_embedding_attempts', {'p_id': person_id}).execute()
    except Exception as e:
        print(f"Error incrementing attempts: {e}")

    background_tasks.add_task(_background_generate_embeddings, person_id, full_name, images, target_image_url)

    return {"status": "success", "message": "Retry queued"}


# ---------------------------------------------------------------------------
# PUT /update-person
# ---------------------------------------------------------------------------
@app.put("/update-person/{person_id}")
async def update_person(
    person_id: str, 
    body: UpdatePersonFullRequest, 
    background_tasks: BackgroundTasks,
    user: dict = Depends(require_role("police", "admin"))
):
    try:
        await missing_persons_service.svc_update_missing_person(
            person_id, body.data, body.images, supabase, FAISSManager.get_instance(), SYNC_SERVER_URL, background_tasks, _background_generate_embeddings
        )
        return {"status": "success", "message": "Person updated"}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in update-person: {exc}")
        return {"status": "error", "detail": str(exc)}

@app.put("/api/v1/missing-persons/{person_id}")
async def update_missing_person(
    person_id: str, 
    body: UpdatePersonFullRequest, 
    background_tasks: BackgroundTasks,
    user: dict = Depends(require_role("police", "admin"))
):
    try:
        person = await missing_persons_service.svc_update_missing_person(
            person_id, body.data, body.images, supabase, FAISSManager.get_instance(), SYNC_SERVER_URL, background_tasks, _background_generate_embeddings
        )
        return {"status": "success", "data": person}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in /api/v1/missing-persons PUT: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))



# ---------------------------------------------------------------------------
# DELETE /remove-person/{person_id}
# ---------------------------------------------------------------------------
@app.delete("/remove-person/{person_id}")
@limiter.limit("10/minute", key_func=user_key_func)
async def remove_person(request: Request, person_id: str, user: dict = Depends(require_role("police", "admin"))):
    try:
        await missing_persons_service.svc_delete_missing_person(
            person_id, user["role"], user["station_id"], supabase, FAISSManager.get_instance(), SYNC_SERVER_URL
        )
        person_id_to_name.pop(person_id, None)
        return {"status": "success", "message": f"Person {person_id} and related stats deleted."}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in remove-person: {exc}")
        return {"status": "error", "detail": str(exc)}

@app.delete("/api/v1/missing-persons/{person_id}")
@limiter.limit("10/minute", key_func=user_key_func)
async def remove_missing_person(request: Request, person_id: str, user: dict = Depends(require_role("police", "admin"))):
    try:
        res = await missing_persons_service.svc_delete_missing_person(
            person_id, user["role"], user["station_id"], supabase, FAISSManager.get_instance(), SYNC_SERVER_URL
        )
        person_id_to_name.pop(person_id, None)
        return res
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Error in /api/v1/missing-persons DELETE: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))

# ---------------------------------------------------------------------------
# GET /sync/embeddings
# ---------------------------------------------------------------------------
@app.get("/sync/embeddings")
async def get_all_embeddings(_key: str = Depends(verify_api_key)):
    """Endpoint for AI pipeline startup recovery."""
    try:
        resp = supabase.table("person_embeddings").select("person_id, id, embedding_vector").execute()
        embeddings = resp.data or []
        
        entries = []
        for e in embeddings:
            pid = e.get("person_id")
            name = person_id_to_name.get(pid, "Unknown")
            entries.append({
                "person_id": pid,
                "embedding_id": e.get("id"),
                "embedding_vector": e.get("embedding_vector"),
                "person_name": name
            })
            
        print(f"[SYNC] Provided {len(entries)} embeddings to pipeline for startup recovery")
        return entries
    except Exception as exc:
        print(f"[SYNC] Error fetching all embeddings: {exc}")
        return []


# ---------------------------------------------------------------------------
# POST /api/v1/detections
# ---------------------------------------------------------------------------

@app.post("/api/v1/detections")
@limiter.limit("30/minute", key_func=pipeline_key_func)
async def create_detection(
    request: Request,
    background_tasks: BackgroundTasks,
    camera_id: str = Form(...),
    global_id: str = Form(...),
    confidence: float = Form(...),
    is_match: str = Form(...),
    person_id: str = Form(None),
    snapshot: UploadFile = File(None),
    _key: str = Depends(verify_api_key),
):
    is_match_bool = is_match.lower() == "true"

    snapshot_bytes: bytes | None = None
    if snapshot is not None:
        snapshot_bytes = await snapshot.read()

    loop = asyncio.get_running_loop()
    background_tasks.add_task(
        _process_detection,
        camera_id=camera_id,
        global_id=global_id,
        confidence=confidence,
        is_match_bool=is_match_bool,
        person_id=person_id,
        snapshot_bytes=snapshot_bytes,
        loop=loop,
    )

    return {"status": "success", "message": "Detection queued"}


def _process_detection(
    camera_id: str,
    global_id: str,
    confidence: float,
    is_match_bool: bool,
    person_id: str | None,
    snapshot_bytes: bytes | None,
    loop: asyncio.AbstractEventLoop = None,
):
    try:
        # a. Lookup camera
        cam_resp = (
            supabase.table("cameras")
            .select("*")
            .eq("id", camera_id)
            .maybe_single()
            .execute()
        )
        camera = cam_resp.data
        if not camera:
            print(f"Error: Camera {camera_id} not found")
            return

        camera_name = camera.get("camera_name", "Unknown Camera")
        station_id = camera.get("station_id")
        district = camera.get("district")
        state = camera.get("state")
        latitude = camera.get("latitude")
        longitude = camera.get("longitude")
        location = camera.get("location", "")

        # c/d. Determine status
        person_name = None
        status = "unmatched"
        matched_person_id = None

        if is_match_bool and person_id:
            try:
                p_resp = (
                    supabase.table("missing_persons")
                    .select("full_name")
                    .eq("id", person_id)
                    .maybe_single()
                    .execute()
                )
                if p_resp.data:
                    person_name = p_resp.data.get("full_name")
            except Exception as exc:
                print(f"Error querying person {person_id}: {exc}")

            status = "matched"
            matched_person_id = person_id
        else:
            matched_person_id = None
            person_name = None

        # e. Upload snapshot
        image_url = None
        if snapshot_bytes:
            try:
                file_path = f"{camera_id}/{uuid4()}.jpg"
                supabase.storage.from_("camera-snapshots").upload(
                    file_path, snapshot_bytes, {"content-type": "image/jpeg"}
                )
                image_url = supabase.storage.from_(
                    "camera-snapshots"
                ).get_public_url(file_path)
            except Exception as exc:
                print(f"Error uploading snapshot: {exc}")

        # f. Insert detection_records (no id)
        detection_id = None
        try:
            det_data = {
                "camera_id": camera_id,
                "camera_name": camera_name,
                "station_id": station_id,
                "tracking_id": global_id,
                "confidence": confidence,
                "person_id": matched_person_id,
                "person_name": person_name,
                "status": status,
                "image_url": image_url,
                "district": district,
                "state": state,
            }
            det_resp = (
                supabase.table("detection_records")
                .insert(det_data)
                .select()
                .execute()
            )
            if det_resp.data:
                detection_id = det_resp.data[0].get("id")
        except Exception as exc:
            print(f"Error inserting detection_record: {exc}")
            traceback.print_exc()

        # g. If matched, insert alerts (no id)
        alert_id = None
        owner_station = None
        if is_match_bool and matched_person_id:
            try:
                # Fetch owning station
                owner_resp = supabase.table("missing_persons").select("police_station_id").eq("id", matched_person_id).maybe_single().execute()
                owner_data = getattr(owner_resp, "data", None) if owner_resp else None
                if owner_data:
                    owner_station = owner_data.get("police_station_id")
                    
                alert_data = {
                    "person_id": matched_person_id,
                    "person_name": person_name,
                    "confidence": int(confidence),
                    "camera_id": camera_id,
                    "station_id": owner_station,
                    "location": location,
                    "image_url": image_url,
                    "status": "active",
                    "latitude": latitude,
                    "longitude": longitude,
                    "detection_record_id": detection_id,
                }
                alert_resp = (
                    supabase.table("alerts")
                    .insert(alert_data)
                    .select()
                    .execute()
                )
                if alert_resp.data:
                    alert_id = alert_resp.data[0].get("id")
                    if loop:
                        try:
                            from realtime_manager import realtime_db_manager
                            asyncio.run_coroutine_threadsafe(
                                realtime_db_manager.broadcast_event("alerts", "INSERT", alert_resp.data[0]),
                                loop
                            )
                            print("[DETECTION] Realtime broadcast initiated.")
                        except Exception as broadcast_exc:
                            print(f"[DETECTION] Realtime broadcast failed: {broadcast_exc}")
            except Exception as exc:
                print(f"Error inserting alert: {exc}")
                traceback.print_exc()

            # h. Insert notification (no id)
            try:
                notif_data = {
                    "title": "Missing Person Detected",
                    "message": (
                        f"{person_name} detected at {camera_name} "
                        f"({confidence:.0f}% confidence)"
                    ),
                    "type": "alert",
                    "target_role": "police",
                    "station_id": owner_station,
                    "is_read": False,
                }
                supabase.table("notifications").insert(notif_data).execute()
            except Exception as exc:
                print(f"Error inserting notification: {exc}")
                traceback.print_exc()

            # i. Insert activity_log (no id, no user_id)
            try:
                log_data = {
                    "action": "SYSTEM_ALERT",
                    "target_type": "alert",
                    "target_id": str(alert_id),
                    "details": (
                        f"AI detected {person_name} at {camera_name}"
                    ),
                }
                supabase.table("activity_logs").insert(log_data).execute()
            except Exception as exc:
                print(f"Error inserting activity_log: {exc}")
                traceback.print_exc()

    except Exception as exc:
        print(f"Detection processing error: {exc}")
        traceback.print_exc()

# ---------------------------------------------------------------------------
# POST /analyze-report
# ---------------------------------------------------------------------------
@app.post("/analyze-report")
@limiter.limit("3/minute")
async def analyze_report(
    request: Request,
    image_urls: list[str] = Form(...),
    reporter_name: str = Form(""),
    reporter_phone: str = Form(""),
    location_text: str = Form(""),
    latitude: float = Form(None),
    longitude: float = Form(None),
    notes: str = Form(""),
    nearest_station_id: str = Form(None),
    target_person_id: str = Form(None)
):
    import httpx
    import datetime
    import numpy as np
    import json
    import asyncio
    
    print(f"\n[REPORT] Received new report submission. Name: {reporter_name}, Location: {location_text}")
    print(f"[REPORT] Uploaded {len(image_urls)} images for analysis.")
    
    analysis_results = []
    best_confidence = -1.0
    best_person_id = None
    best_image_url = None
    
    unique_matched_persons = set()

    try:
        async with httpx.AsyncClient() as client:
            for i_url in image_urls:
                img_res = {
                    "image_url": i_url,
                    "face_detected": False,
                    "confidence": 0.0,
                    "person_id": None
                }
                try:
                    resp = await client.get(i_url, timeout=30)
                    resp.raise_for_status()
                    image_bytes = resp.content
                    
                    try:
                        embedding = FacePipeline.get_instance().get_embedding_from_bytes(image_bytes).tolist()
                        img_res["face_detected"] = True
                        
                        conf = 0.0
                        pid = None
                        
                        if target_person_id:
                            target_emb_resp = supabase.table("person_embeddings").select("embedding_vector").eq("person_id", target_person_id).execute()
                            if target_emb_resp.data:
                                emb_list = [np.array(r["embedding_vector"]) for r in target_emb_resp.data]
                                query_emb = np.array(embedding)
                                query_norm = query_emb / np.linalg.norm(query_emb)
                                max_sim = 0.0
                                for db_emb in emb_list:
                                    db_norm = db_emb / np.linalg.norm(db_emb)
                                    sim = np.dot(query_norm, db_norm)
                                    if sim > max_sim:
                                        max_sim = sim
                                
                                conf = float(max_sim * 100)
                                conf = min(100.0, max(0.0, conf))
                                pid = target_person_id
                        else:
                            faiss_result = FaceSearchEngine.get_instance().search(embedding)
                            conf = faiss_result.get("conf", 0.0)
                            pid = faiss_result.get("person_id")
                        
                        img_res["confidence"] = conf
                        img_res["person_id"] = pid
                        
                        if conf > best_confidence:
                            best_confidence = conf
                            best_person_id = pid
                            best_image_url = i_url
                            
                        if conf >= 75.0 and pid:
                            unique_matched_persons.add(pid)
                            
                    except Exception as ai_exc:
                        print(f"AI Pipeline failed for image {i_url}: {ai_exc}")
                except Exception as dl_exc:
                    print(f"Download failed for image {i_url}: {dl_exc}")
                    
                analysis_results.append(img_res)

        print(f"[REPORT] AI analysis complete. Best confidence: {best_confidence}%. Destination person_id: {best_person_id}")

        def cleanup_images():
            bucket_marker = '/storage/v1/object/public/report-images/'
            paths_to_remove = []
            for i_url in image_urls:
                if bucket_marker in i_url:
                    parts = i_url.split(bucket_marker)
                    if len(parts) == 2:
                        paths_to_remove.append(parts[1].split("?")[0])
            if paths_to_remove:
                try:
                    supabase.storage.from_("report-images").remove(paths_to_remove)
                    print(f"Removed bad report images: {paths_to_remove}")
                except Exception as e:
                    print(f"Failed to delete bad report images: {e}")

        # Conflict Detection
        if len(unique_matched_persons) > 1:
            print("[REPORT] Conflicting matches detected. Rejecting report.")
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "Conflicting high-confidence matches detected across images."
            }

        # Apply Thresholds
        if best_confidence < 0:
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "No clear face detected in any image."
            }
            
        is_high_confidence = (best_confidence >= 75.0)
        is_review_needed = bool(target_person_id and (25.0 <= best_confidence < 75.0))

        if (not is_high_confidence and not target_person_id) or (best_confidence < 25.0 and target_person_id):
            print(f"[REPORT] Report rejected (No match found). Confidence: {best_confidence}%")
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "No relevant match found."
            }

        ai_confidence = int(best_confidence)
        
        person_name = "Unknown"
        owner_station = nearest_station_id
        if best_person_id:
            person_resp = supabase.table("missing_persons").select("full_name, police_station_id").eq("id", best_person_id).maybe_single().execute()
            if person_resp.data:
                person_name = person_resp.data["full_name"]
                if person_resp.data.get("police_station_id"):
                    owner_station = person_resp.data["police_station_id"]

        report_id = None
        match_status = "matched" if is_high_confidence else "review_needed"
        
        if is_high_confidence:
            report_data = {
                "reporter_name": reporter_name,
                "reporter_phone": reporter_phone,
                "report_location": location_text,
                "gps_lat": latitude,
                "gps_lng": longitude,
                "notes": notes,
                "uploaded_images": image_urls,
                "best_image_url": best_image_url,
                "analysis_results": analysis_results,
                "match_status": "matched",
                "ai_confidence": ai_confidence,
                "detected_person_id": best_person_id,
                "nearest_station_id": owner_station,
                "status": "matched",
                "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
            }
            report_resp = supabase.table("public_reports").insert(report_data).select().execute()
            report_id = report_resp.data[0]["id"] if report_resp.data else None
            print(f"[REPORT] Inserted into public_reports (ID: {report_id})")
        else:
            print(f"[REPORT] Low confidence match ({ai_confidence}%). Targeting review_needed_reports.")
            review_data = {
                "reporter_name": reporter_name,
                "reporter_phone": reporter_phone,
                "location": location_text,
                "latitude": latitude,
                "longitude": longitude,
                "notes": notes,
                "image_url": image_urls[0],
                "best_image_url": best_image_url,
                "analysis_results": analysis_results,
                "confidence": ai_confidence,
                "target_person_id": best_person_id,
                "station_id": owner_station,
                "status": "pending"
            }
            review_resp = supabase.table("review_needed_reports").insert(review_data).select().execute()
            report_id = review_resp.data[0]["id"] if review_resp.data else None
            print(f"[REPORT] Inserted into review_needed_reports (ID: {report_id})")

        if is_high_confidence and best_person_id:
            alert_data = {
                "person_id": best_person_id,
                "person_name": person_name,
                "confidence": ai_confidence,
                "camera_id": None,
                "station_id": owner_station,
                "location": location_text,
                "image_url": best_image_url,
                "status": "active",
                "latitude": latitude,
                "longitude": longitude,
            }
            alert_resp = supabase.table("alerts").insert(alert_data).select().execute()
            alert_id = alert_resp.data[0]["id"] if alert_resp.data else None
            print(f"[REPORT] Alert created (ID: {alert_id})")
            
            if alert_resp.data:
                try:
                    asyncio.create_task(realtime_db_manager.broadcast_event("alerts", "INSERT", alert_resp.data[0]))
                    print("[REPORT] Realtime broadcast initiated.")
                except Exception as broadcast_exc:
                    print(f"[REPORT] Realtime broadcast failed: {broadcast_exc}. Report already committed, returning success to client.")

            supabase.table("notifications").insert({
                "title": "🎯 AI Match Found from Public Sighting",
                "message": f"SafeVision AI matched a public sighting to {person_name} with {ai_confidence}% confidence at {location_text}.",
                "type": "alert",
                "target_role": "police",
                "station_id": owner_station,
                "is_read": False,
            }).execute()

            supabase.table("activity_logs").insert({
                "action": "SYSTEM_ALERT",
                "target_type": "alert",
                "target_id": str(alert_id),
                "details": f"AI matched public sighting to {person_name}",
            }).execute()
            
            supabase.table("activity_logs").insert({
                "action": "PUBLIC_REPORT_SUBMITTED",
                "target_type": "public_report",
                "target_id": str(report_id),
                "details": f"New public sighting report submitted at {location_text}",
            }).execute()
            
            supabase.table("notifications").insert({
                "title": "New Public Sighting Report",
                "message": f"A citizen submitted a sighting report near {location_text}.",
                "type": "alert",
                "target_role": "police",
                "station_id": owner_station,
                "is_read": False,
            }).execute()

        elif is_review_needed:
            try:
                if 'review_resp' in locals() and review_resp and review_resp.data:
                    asyncio.create_task(realtime_db_manager.broadcast_event("review_needed_reports", "INSERT", review_resp.data[0]))
                    print("[REPORT] Realtime broadcast initiated for review_needed_reports.")
            except Exception as broadcast_exc:
                print(f"[REPORT] Realtime broadcast failed for review_needed_reports: {broadcast_exc}")

            try:
                supabase.table("activity_logs").insert({
                    "action": "REVIEW_NEEDED_SUBMITTED",
                    "target_type": "review_needed",
                    "target_id": str(report_id),
                    "details": f"New low-confidence sighting requires review for {person_name} at {location_text}",
                }).execute()
            except Exception as e:
                pass
            
            try:
                supabase.table("notifications").insert({
                    "title": "Sighting Review Needed",
                    "message": f"A new sighting report for {person_name} requires police verification.",
                    "type": "alert",
                    "target_role": "police",
                    "station_id": owner_station,
                    "is_read": False,
                }).execute()
            except Exception as e:
                pass

        return {
            "success": True,
            "accepted": True,
            "report_id": report_id,
            "resource": "public_report" if is_high_confidence else "review_needed_report",
            "match_status": match_status,
            "ai_confidence": ai_confidence,
            "detected_person_id": best_person_id
        }

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        print(f"[REPORT] Unexpected internal error in analyze_report: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Internal server error during report processing.")
# DELETE /api/v1/public-reports/{report_id}
# ---------------------------------------------------------------------------
@app.delete("/api/v1/public-reports/{report_id}")
@limiter.limit("10/minute", key_func=user_key_func)
async def delete_public_report(request: Request, report_id: str, user: dict = Depends(require_role("police", "admin"))):
    user_role = user["role"]

    # 2. Fetch report
    resp = supabase.table("public_reports").select("uploaded_images, nearest_station_id").eq("id", report_id).maybe_single().execute()
    report = resp.data
    if not report:
        return {"status": "error", "detail": "Report not found"}

    if user_role != "admin" and report.get("nearest_station_id") != user["station_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    # 3. Delete Images from Storage
    if report.get("uploaded_images"):
        bucket_marker = '/storage/v1/object/public/report-images/'
        paths_to_remove = []
        for img in report["uploaded_images"]:
            if type(img) == str and bucket_marker in img:
                parts = img.split(bucket_marker)
                if len(parts) == 2:
                    paths_to_remove.append(parts[1].split("?")[0])
        
        if paths_to_remove:
            try:
                supabase.storage.from_("report-images").remove(paths_to_remove)
                print(f"Removed report images: {paths_to_remove}")
            except Exception as e:
                print(f"Failed to delete images from storage: {e}")

    # (No alerts are directly linked to public_reports by report_id in this schema)

    # 5. Delete Report Row
    try:
        supabase.table("public_reports").delete().eq("id", report_id).execute()
    except Exception as e:
        print(f"Failed to delete report row: {e}")
        raise HTTPException(status_code=500, detail=str(e))

    return {"status": "success", "message": f"Report {report_id} and related images deleted."}

# ---------------------------------------------------------------------------
# POST /sync
@app.put("/api/v1/admin/stations/{station_id}/status")
async def update_station_status(
    station_id: str,
    payload: StationStatusUpdate,
    user: dict = Depends(require_role("admin"))
):
    try:
        res = supabase.table("police_stations").update({
            "approval_status": payload.approval_status
        }).eq("id", station_id).execute()
        
        if not getattr(res, "data", None):
            raise HTTPException(status_code=404, detail="Station not found")
            
        return {"status": "success", "message": f"Station {station_id} updated to {payload.approval_status}"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Failed to update station status: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

# ---------------------------------------------------------------------------
@app.post("/sync", response_model=SyncResponse)
async def sync(user: dict = Depends(require_role("admin"))):
    return _run_sync()

# ---------------------------------------------------------------------------
# POST /api/v1/resolve-person/{person_id}
# ---------------------------------------------------------------------------
@app.post("/api/v1/resolve-person/{person_id}")
@limiter.limit("5/minute", key_func=user_key_func)
async def resolve_person(request: Request, person_id: str, payload: ResolvePersonRequest, user: dict = Depends(require_role("police", "admin"))):
    import datetime
    
    resolved_by_user_id = payload.resolved_by_user_id
    user_data = {}
    if resolved_by_user_id:
        user_resp = supabase.table("users").select("id, role, station_id").eq("id", resolved_by_user_id).maybe_single().execute()
        if user_resp.data:
            user_data = user_resp.data

    try:
        # Step 1: Fetch missing_persons record
        person_resp = supabase.table("missing_persons").select("*").eq("id", person_id).maybe_single().execute()
        person = person_resp.data
        if not person:
            raise HTTPException(status_code=404, detail="Person not found")

        # Step 2: Insert into resolved_cases
        reported_at = person.get("created_at")
        found_at = datetime.datetime.utcnow().isoformat() + "Z"
        
        try:
            r_str = reported_at.replace(' ', 'T')
            if r_str.endswith('+00'): r_str += ':00'
            if r_str.endswith('Z'): r_str = r_str[:-1] + '+00:00'
            reported_date = datetime.datetime.fromisoformat(r_str)
            found_date = datetime.datetime.now(datetime.timezone.utc)
            resolution_time_hours = (found_date - reported_date).total_seconds() / 3600.0
        except Exception as e:
            print(f"Time parse error: {e}")
            resolution_time_hours = 0.0

        import uuid
        def is_valid_uuid(val):
            if not val: return False
            try:
                uuid.UUID(str(val))
                return True
            except ValueError:
                return False

        final_cam_id = payload.final_detection_camera_id
        if not is_valid_uuid(final_cam_id):
            final_cam_id = None

        r_user_id = resolved_by_user_id if is_valid_uuid(resolved_by_user_id) else None
        
        reported_station = person.get("police_station_id")
        reported_station = reported_station if is_valid_uuid(reported_station) else None
        
        found_station = user_data.get("station_id") or person.get("police_station_id")
        found_station = found_station if is_valid_uuid(found_station) else None

        resolved_case_data = {
            "original_missing_person_id": str(person_id),
            "person_name": person.get("full_name"),
            "age": person.get("age"),
            "gender": person.get("gender"),
            "last_seen_location": person.get("last_seen_location"),
            "found_location": payload.found_location,
            "reported_station_id": str(reported_station) if reported_station else None,
            "found_by_station_id": str(found_station) if found_station else None,
            "resolved_by_user_id": str(r_user_id) if r_user_id else None,
            "reported_at": reported_at,
            "found_at": found_at,
            "resolution_time_hours": resolution_time_hours,
            "final_confidence": payload.final_confidence,
            "final_detection_camera_id": str(final_cam_id) if final_cam_id else None,
            "final_snapshot_url": payload.final_snapshot_url,
            "final_detection_time": payload.final_detection_time.isoformat() if payload.final_detection_time else None,
            "found_method": payload.found_method.value,
            "resolution_notes": payload.resolution_notes,
        }

        supabase.table("resolved_cases").insert(resolved_case_data).execute()

        # Step 3: Update alerts status to resolved and remove foreign keys
        supabase.table("alerts").update({"status": "resolved", "detection_record_id": None, "person_id": None}).eq("person_id", person_id).execute()

        # Delete camera snapshots for this person
        det_resp = supabase.table("detection_records").select("image_url").eq("person_id", person_id).execute()
        cam_paths = []
        cam_bucket_marker = '/storage/v1/object/public/camera-snapshots/'
        if det_resp.data:
            for rec in det_resp.data:
                url = rec.get("image_url")
                if url and url != payload.final_snapshot_url:
                    parts = url.split(cam_bucket_marker)
                    if len(parts) == 2:
                        cam_paths.append(parts[1])
        if cam_paths:
            try:
                supabase.storage.from_("camera-snapshots").remove(cam_paths)
            except Exception as e:
                print(f"Error removing camera snapshots: {e}")

        # Clean up public reports and their images
        reports_resp1 = supabase.table("public_reports").select("id, uploaded_images").eq("detected_person_id", person_id).execute()
        reports_resp2 = supabase.table("public_reports").select("id, uploaded_images").eq("linked_person_id", person_id).execute()
        
        all_reports = (reports_resp1.data or []) + (reports_resp2.data or [])
        report_images_to_delete = []
        report_bucket_marker = '/storage/v1/object/public/report-images/'
        
        for r in all_reports:
            imgs = r.get("uploaded_images") or []
            for img in imgs:
                if img == payload.final_snapshot_url:
                    continue
                parts = img.split(report_bucket_marker)
                if len(parts) == 2:
                    report_images_to_delete.append(parts[1])
                    
        if report_images_to_delete:
            try:
                supabase.storage.from_("report-images").remove(report_images_to_delete)
            except Exception as e:
                print(f"Error removing report images: {e}")
                
        # Now delete the reports
        supabase.table("public_reports").delete().eq("detected_person_id", person_id).execute()
        supabase.table("public_reports").delete().eq("linked_person_id", person_id).execute()

        # Step 4: Delete detection_records, person_embeddings, missing_persons
        supabase.table("detection_records").delete().eq("person_id", person_id).execute()
        supabase.table("person_embeddings").delete().eq("person_id", person_id).execute()
        supabase.table("missing_persons").delete().eq("id", person_id).execute()

        # Step 5: Delete unused images from storage
        if person.get("images"):
            bucket_marker = '/storage/v1/object/public/missing-person-images/'
            paths_to_remove = []
            for img in person["images"]:
                if img == payload.final_snapshot_url:
                    continue
                parts = img.split(bucket_marker)
                if len(parts) == 2:
                    paths_to_remove.append(parts[1])
            if paths_to_remove:
                try:
                    supabase.storage.from_("missing-person-images").remove(paths_to_remove)
                except Exception as e:
                    print(f"Error removing images for {person_id}: {e}")

        person_id_to_name.pop(person_id, None)

        # Step 6: Update FAISS and notify AI pipeline
        try:
            FAISSManager.get_instance().remove_person(person_id, save_to_disk=True)
        except Exception as e:
            print(f"[FAISS] Failed to update local index: {e}")

        try:
            import requests
            sync_r = requests.post(f"{SYNC_SERVER_URL}/remove_person", json={"person_id": person_id}, timeout=2)
        except Exception as e:
            print(f"[SYNC] Pipeline unavailable: {e}")

        return {"status": "success", "message": "Person resolved and archived successfully."}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error resolving person: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------------------------
# Camera Management
# ---------------------------------------------------------------------------
@app.get("/api/v1/cameras")
async def get_cameras(scope: str = "all", station_id: str = None):
    try:
        q = supabase.table("cameras").select("*")
        if scope == "online":
            q = q.eq("status", "online")
        if station_id:
            q = q.eq("station_id", station_id)
        resp = q.execute()
        return {"status": "success", "data": resp.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/cameras/{camera_id}")
async def get_camera_by_id(camera_id: str):
    try:
        resp = supabase.table("cameras").select("*").eq("id", camera_id).maybe_single().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Camera not found")
        return {"status": "success", "data": resp.data}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

from models import CameraCreateRequest, CameraUpdateRequest

@app.post("/api/v1/cameras")
async def create_camera(payload: CameraCreateRequest, user: dict = Depends(require_role("admin"))):
    try:
        data = payload.model_dump(mode="json", exclude_unset=True)
        resp = supabase.table("cameras").insert(data).select().execute()
        new_camera = resp.data[0] if resp.data else None
        
        if new_camera:
            # Sync MediaMTX
            try:
                import mediamtx_service
                await mediamtx_service.register_path(new_camera["id"], new_camera.get("stream_url", ""))
            except Exception as e:
                print(f"MediaMTX sync failed: {e}")
                
            # Sync AI Pipeline
            try:
                import httpx
                async with httpx.AsyncClient() as client:
                    await client.post(
                        f"{SYNC_SERVER_URL}/sync_camera_action",
                        json={"action": "add", "camera_id": str(new_camera["id"])},
                        timeout=5.0
                    )
            except Exception as e:
                print(f"AI sync failed: {e}")
                
            # Broadcast to frontend
            try:
                await realtime_db_manager.broadcast_event("cameras", "INSERT", new_camera)
            except Exception as e:
                print(f"Realtime broadcast failed: {e}")

        return {"status": "success", "data": new_camera}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/v1/cameras/{camera_id}")
async def update_camera(camera_id: str, payload: CameraUpdateRequest, user: dict = Depends(require_role("admin"))):
    try:
        data = payload.model_dump(mode="json", exclude_unset=True)
        if not data:
            return {"status": "success", "data": None}
        resp = supabase.table("cameras").update(data).eq("id", camera_id).select().execute()
        updated_camera = resp.data[0] if resp.data else None
        
        if updated_camera:
            # Sync MediaMTX
            try:
                import mediamtx_service
                await mediamtx_service.update_path(updated_camera["id"], updated_camera.get("stream_url", ""))
            except Exception as e:
                print(f"MediaMTX sync failed: {e}")
                
            # Sync AI Pipeline
            try:
                import httpx
                async with httpx.AsyncClient() as client:
                    await client.post(
                        f"{SYNC_SERVER_URL}/sync_camera_action",
                        json={"action": "update", "camera_id": str(updated_camera["id"])},
                        timeout=5.0
                    )
            except Exception as e:
                print(f"AI sync failed: {e}")
                
            # Broadcast to frontend
            try:
                await realtime_db_manager.broadcast_event("cameras", "UPDATE", updated_camera)
            except Exception as e:
                print(f"Realtime broadcast failed: {e}")

        return {"status": "success", "data": updated_camera}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/v1/cameras/{camera_id}")
async def delete_camera(camera_id: str, user: dict = Depends(require_role("admin"))):
    try:
        # Cascade delete manually since ON DELETE CASCADE is missing on foreign keys
        supabase.table("alerts").delete().eq("camera_id", camera_id).execute()
        supabase.table("camera_station_access").delete().eq("camera_id", camera_id).execute()
        supabase.table("detection_records").delete().eq("camera_id", camera_id).execute()

        # Delete camera from DB
        resp = supabase.table("cameras").delete().eq("id", camera_id).select().execute()

        # Clean up MediaMTX streaming paths
        try:
            from mediamtx_service import remove_path
            await remove_path(camera_id)
        except Exception as e:
            print(f"MediaMTX cleanup failed: {e}")

        # Clean up AI pipeline sync server
        try:
            async with httpx.AsyncClient() as client:
                await client.post(
                    f"{SYNC_SERVER_URL}/sync_camera_action",
                    json={"action": "delete", "camera_id": str(camera_id)},
                    timeout=5.0
                )
        except Exception as e:
            print(f"AI cleanup failed: {e}")

        deleted_camera = resp.data[0] if resp.data else None
        
        # Broadcast to frontend
        if deleted_camera:
            try:
                await realtime_db_manager.broadcast_event("cameras", "DELETE", deleted_camera)
            except Exception as e:
                print(f"Realtime broadcast failed: {e}")

        return {"status": "success", "data": deleted_camera}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------------------------
# Camera Access
# ---------------------------------------------------------------------------
@app.get("/api/v1/camera-access")
async def get_camera_access(station_id: str = None, camera_id: str = None):
    try:
        q = supabase.table("camera_station_access").select("*")
        if station_id:
            q = q.eq("station_id", station_id)
        if camera_id:
            q = q.eq("camera_id", camera_id)
        resp = q.execute()
        return {"status": "success", "data": resp.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

from models import CameraAccessRequest

@app.post("/api/v1/camera-access")
async def create_camera_access(payload: CameraAccessRequest, user: dict = Depends(require_role("admin"))):
    try:
        data = payload.model_dump(mode="json", exclude_unset=True)
        resp = supabase.table("camera_station_access").insert(data).select().execute()
        return {"status": "success", "data": resp.data[0] if resp.data else None}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/v1/camera-access")
async def delete_camera_access(station_id: str, camera_id: str, user: dict = Depends(require_role("admin"))):
    try:
        resp = supabase.table("camera_station_access").delete().eq("station_id", station_id).eq("camera_id", camera_id).select().execute()
        return {"status": "success", "data": resp.data[0] if resp.data else None}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/cameras/sync")
async def sync_cameras(
    payload: CameraSyncRequest,
    user: dict = Depends(require_role("police", "admin"))
):
    """
    Called by Next.js frontend when a camera is added/updated/deleted.
    Forwards the action to the AI Pipeline's sync server to update threads.
    """
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{SYNC_SERVER_URL}/sync_camera_action",
                json={"action": payload.action, "camera_id": str(payload.camera_id)},
                timeout=5.0
            )
            resp.raise_for_status()
            
        return {"status": "success", "message": f"Camera {payload.action} signal sent to pipeline."}
    except httpx.RequestError as e:
        print(f"Error communicating with AI Pipeline sync server: {e}")
        return {"status": "error", "message": "Pipeline sync server unreachable."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# TELEMETRY WEBSOCKETS (Phase 2)
# ---------------------------------------------------------------------------
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)

telemetry_manager = ConnectionManager()

class TelemetryPayload(BaseModel):
    events: list[dict]

@app.post("/api/pipeline/telemetry/ingest")
async def ingest_telemetry(payload: TelemetryPayload, _key: str = Depends(verify_api_key)):
    """Receives AI detection bounding boxes and broadcasts them to all UI clients."""
    await telemetry_manager.broadcast({"type": "telemetry", "events": payload.events})
    return {"status": "ok"}

@app.websocket("/api/pipeline/telemetry/ws")
async def websocket_telemetry(websocket: WebSocket):
    """Next.js clients connect here to receive live bounding boxes."""
    await telemetry_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        telemetry_manager.disconnect(websocket)


# ---------------------------------------------------------------------------
# GET /health
# ---------------------------------------------------------------------------
# REVIEW NEEDED REPORTS ENDPOINTS (RECOVERED)
# ---------------------------------------------------------------------------
from pydantic import BaseModel
class ReviewActionPayload(BaseModel):
    action: str  # 'confirm', 'reject', 'restore'

@app.get("/api/v1/review-needed-reports")
async def get_review_needed_reports(request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        query = supabase.table("review_needed_reports").select("*").order("created_at", desc=True)
        if user["role"] != "admin":
            query = query.eq("station_id", user["station_id"])
        resp = query.execute()
        return {"data": resp.data or [], "error": None}
    except Exception as e:
        print(f"Error fetching review needed reports: {e}")
        return {"data": [], "error": str(e)}

@app.get("/api/v1/review-needed-reports/{report_id}")
async def get_review_needed_report_by_id(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        query = supabase.table("review_needed_reports").select("*").eq("id", report_id)
        if user["role"] != "admin":
            query = query.eq("station_id", user["station_id"])
        resp = query.maybe_single().execute()
        return {"data": resp.data or None, "error": None}
    except Exception as e:
        print(f"Error fetching review needed report by id: {e}")
        return {"data": None, "error": str(e)}


@app.post("/api/v1/review-needed-reports/{report_id}/confirm")
async def confirm_review_report(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    import datetime
    import asyncio
    try:
        # Fetch the review report
        query = supabase.table("review_needed_reports").select("*").eq("id", report_id)
        if user["role"] != "admin":
            query = query.eq("station_id", user["station_id"])
        rev_resp = query.maybe_single().execute()
        
        if not rev_resp.data:
            raise HTTPException(status_code=404, detail="Report not found or not authorized")
        
        rev_data = rev_resp.data
        
        if rev_data.get("status") == "confirmed":
            return {"status": "success", "message": "Already confirmed"}

        person_id = rev_data.get("target_person_id")
        owner_station = rev_data.get("station_id")

        person_name = "Unknown"
        if person_id:
            person_resp = supabase.table("missing_persons").select("full_name").eq("id", person_id).maybe_single().execute()
            if person_resp.data:
                person_name = person_resp.data["full_name"]

        # 1. Create permanent public report
        pub_data = {
            "reporter_name": rev_data.get("reporter_name"),
            "reporter_phone": rev_data.get("reporter_phone"),
            "report_location": rev_data.get("location"),
            "gps_lat": rev_data.get("latitude"),
            "gps_lng": rev_data.get("longitude"),
            "notes": rev_data.get("notes"),
            "uploaded_images": [rev_data.get("image_url")] if rev_data.get("image_url") else [],
            "best_image_url": rev_data.get("best_image_url") or rev_data.get("image_url"),
            "analysis_results": rev_data.get("analysis_results") or [],
            "match_status": "matched",
            "ai_confidence": rev_data.get("confidence"),
            "detected_person_id": person_id,
            "nearest_station_id": owner_station,
            "status": "matched",
            "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        pub_resp = supabase.table("public_reports").insert(pub_data).select().execute()
        new_pub_id = pub_resp.data[0]["id"] if pub_resp.data else None

        # 2. Create Alert
        alert_data = {
            "person_id": person_id,
            "person_name": person_name,
            "confidence": rev_data.get("confidence"),
            "station_id": owner_station,
            "location": rev_data.get("location"),
            "image_url": rev_data.get("best_image_url") or rev_data.get("image_url"),
            "status": "active",
            "latitude": rev_data.get("latitude"),
            "longitude": rev_data.get("longitude"),
        }
        alert_resp = supabase.table("alerts").insert(alert_data).select().execute()
        alert_id = alert_resp.data[0]["id"] if alert_resp.data else None
        
        if alert_resp.data:
            asyncio.create_task(realtime_db_manager.broadcast_event("alerts", "INSERT", alert_resp.data[0]))

        # 3. Activity Logs
        supabase.table("activity_logs").insert({
            "action": "SYSTEM_ALERT",
            "target_type": "alert",
            "target_id": str(alert_id),
            "details": f"Officer confirmed sighting for {person_name}",
        }).execute()

        # 4. Delete temporary review record
        supabase.table("review_needed_reports").delete().eq("id", report_id).execute()

        return {"status": "success", "message": "Report confirmed"}
    except Exception as e:
        print(f"Error confirming review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/review-needed-reports/{report_id}/reject")
async def reject_review_report(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        # Verify ownership
        query = supabase.table("review_needed_reports").select("id").eq("id", report_id)
        if user["role"] != "admin":
            query = query.eq("station_id", user["station_id"])
        if not query.maybe_single().execute().data:
            raise HTTPException(status_code=404, detail="Report not found or not authorized")

        import datetime
        expires_at = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=7)).isoformat()
        supabase.table("review_needed_reports").update({
            "status": "rejected",
            "expires_at": expires_at
        }).eq("id", report_id).execute()
        
        # Log it
        supabase.table("activity_logs").insert({
            "action": "REVIEW_REPORT_REJECTED",
            "target_type": "review_needed",
            "target_id": report_id,
            "details": f"Officer rejected sighting report",
        }).execute()
        return {"status": "success", "message": "Report rejected"}
    except Exception as e:
        print(f"Error rejecting review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/review-needed-reports/{report_id}/restore")
async def restore_review_report(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        # Verify ownership
        query = supabase.table("review_needed_reports").select("id").eq("id", report_id)
        if user["role"] != "admin":
            query = query.eq("station_id", user["station_id"])
        if not query.maybe_single().execute().data:
            raise HTTPException(status_code=404, detail="Report not found or not authorized")

        updated_resp = supabase.table("review_needed_reports").update({
            "status": "pending"
        }).eq("id", report_id).select("*").execute()
        
        if updated_resp.data:
            import asyncio
            asyncio.create_task(realtime_db_manager.broadcast_event("review_needed_reports", "UPDATE", updated_resp.data[0]))
        
        supabase.table("activity_logs").insert({
            "action": "REVIEW_REPORT_RESTORED",
            "target_type": "review_needed",
            "target_id": report_id,
            "details": f"Officer restored sighting report",
        }).execute()
        return {"status": "success", "message": "Report restored"}
    except Exception as e:
        print(f"Error restoring review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/v1/auth/session/login")
async def login_session(request: Request, response: Response):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="No authorization header")
        
    token = auth_header.split("Bearer ", 1)[1]
    
    # We set sv_session cookie containing the Firebase token
    # httponly=True protects it from XSS
    # samesite="lax" allows it to be sent with top-level navigations
    response.set_cookie(
        key="sv_session", 
        value=token, 
        httponly=True,
        samesite="lax",
        secure=False  # Set to True in production with HTTPS
    )
    return {"status": "success", "message": "Secure session created"}

@app.post("/api/v1/auth/session/logout")
async def logout_session(response: Response):
    response.delete_cookie("sv_session")
    return {"status": "success", "message": "Logged out"}

@app.get("/api/v1/auth/verify")
async def verify_session(request: Request):
    session_token = request.cookies.get("sv_session")
    if not session_token:
        return {"authenticated": False}
        
    try:
        from auth import verify_firebase_token
        token_data = verify_firebase_token(session_token)
        uid = token_data.get("uid")
        if not uid:
            return {"authenticated": False}
            
        # Fetch user role and status from Supabase
        user_resp = supabase.table("users").select("role, status").eq("firebase_uid", uid).maybe_single().execute()
        if not user_resp.data:
            return {"authenticated": False}
            
        return {
            "authenticated": True,
            "role": user_resp.data.get("role"),
            "status": user_resp.data.get("status", "active")
        }
    except Exception as e:
        print(f"Verify session error: {e}")
        return {"authenticated": False}

@app.get("/api/v1/public-reports/{report_id}")
async def get_public_report(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        query = supabase.table("public_reports").select("*").eq("id", report_id)
        if user["role"] != "admin":
            query = query.eq("nearest_station_id", user["station_id"])
        resp = query.maybe_single().execute()
        
        if not resp.data:
            raise HTTPException(status_code=404, detail="Report not found")
        return {"data": resp.data}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching report: {e}")
        raise HTTPException(status_code=500, detail=str(e))
        
@app.get("/api/v1/public-reports")
async def get_public_reports(request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        query = supabase.table("public_reports").select("*").order("created_at", desc=True)
        if user["role"] != "admin":
            query = query.eq("nearest_station_id", user["station_id"])
        resp = query.execute()
        return {"data": resp.data or []}
    except Exception as e:
        print(f"Error fetching reports: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/v1/public-reports/{report_id}")
async def update_public_report(report_id: str, request: Request, user: dict = Depends(require_role("police", "admin"))):
    try:
        # First verify ownership
        check_query = supabase.table("public_reports").select("id").eq("id", report_id)
        if user["role"] != "admin":
            check_query = check_query.eq("nearest_station_id", user["station_id"])
        check_resp = check_query.maybe_single().execute()
        
        if not check_resp.data:
            raise HTTPException(status_code=404, detail="Report not found or not authorized")
            
        data = await request.json()
        resp = supabase.table("public_reports").update(data).eq("id", report_id).select("*").execute()
        
        if not resp.data:
            raise HTTPException(status_code=404, detail="Report not found")
        return {"data": resp.data[0]}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error updating report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/activity_logs")
async def create_activity_log(request: Request):
    try:
        data = await request.json()
        if data.get("user_id") == "system":
            data["user_id"] = None
            
        resp = supabase.table("activity_logs").insert(data).select().execute()
        return {"status": "success", "data": resp.data[0] if resp.data else None}
    except Exception as e:
        print(f"Error creating activity log: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/activity_logs")
async def get_activity_logs(request: Request):
    try:
        # Assuming we just need recent logs for the dashboard
        resp = supabase.table("activity_logs").select("*").order("created_at", desc=True).limit(50).execute()
        return {"data": resp.data or []}
    except Exception as e:
        print(f"Error fetching activity logs: {e}")
        raise HTTPException(status_code=500, detail=str(e))
@app.get("/health", response_model=HealthResponse)
async def health():
    total_embeddings = 0
    try:
        emb_resp = (
            supabase.table("person_embeddings")
            .select("id", count="exact")
            .execute()
        )
        total_embeddings = emb_resp.count or 0
    except Exception as exc:
        print(f"Error counting embeddings: {exc}")

    return HealthResponse(
        status="online",
        faiss_ready=faiss_ready,
        total_persons=len(person_id_to_name),
        total_embeddings=total_embeddings,
    )
