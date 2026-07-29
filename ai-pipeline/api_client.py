"""
api_client.py — Non-blocking HTTP client for SafeVision FastAPI.
Sends detections, person registrations, and sync requests.
All calls run in background threads to avoid blocking the AI pipeline.
"""

import requests
import threading
from config import FASTAPI_URL, PIPELINE_API_KEY

def _auth_headers():
    return {"Authorization": f"Bearer {PIPELINE_API_KEY}"}


# ── Detection Sending ─────────────────────────────────────────

def _send_detection_bg(payload, files):
    """Background worker: sends detection to FastAPI."""
    try:
        response = requests.post(
            f"{FASTAPI_URL}/api/v1/detections",
            data=payload,
            files=files,
            headers=_auth_headers(),
            timeout=10
        )
        if response.status_code != 200:
            print(f"[API] Detection send failed: {response.text}")
        else:
            pid = payload.get("person_id", "Unknown")
            print(f"[API] Detection sent: person_id={pid}")
    except Exception as e:
        print(f"[API] Detection error: {e}")


def send_detection(camera_id, global_id, confidence, is_match,
                   person_id=None, snapshot_path=None):
    """
    Send a detection event to FastAPI. Non-blocking (background thread).

    Args:
        camera_id: Camera ID string (e.g., 'cam_mod4r0ew_nsan')
        global_id: Tracking ID from BoT-SORT
        confidence: Float confidence percentage
        is_match: Boolean — True if FAISS matched above threshold
        person_id: UUID string of matched person (None if unmatched)
        snapshot_path: Path to saved snapshot JPEG (optional)
    """
    payload = {
        "camera_id": camera_id,
        "global_id": global_id,
        "confidence": confidence,
        "is_match": str(is_match).lower(),
    }

    if person_id:
        payload["person_id"] = person_id

    files = None
    if snapshot_path:
        try:
            with open(snapshot_path, "rb") as f:
                file_bytes = f.read()
            files = {"snapshot": ("snapshot.jpg", file_bytes, "image/jpeg")}
        except Exception as e:
            print(f"[API] Failed to read snapshot: {e}")

    threading.Thread(
        target=_send_detection_bg,
        args=(payload, files),
        daemon=True
    ).start()


# ── Person Management ─────────────────────────────────────────

def register_person(person_id):
    """Trigger embedding generation for a new missing person."""
    try:
        r = requests.post(
            f"{FASTAPI_URL}/register-person",
            json={"person_id": person_id},
            headers=_auth_headers(),
            timeout=60
        )
        print(f"[API] Register person: {r.json()}")
        return r.json()
    except Exception as e:
        print(f"[API] Register error: {e}")
        return None


def update_person(person_id):
    """Re-generate embeddings when person photos change."""
    try:
        r = requests.put(
            f"{FASTAPI_URL}/update-person",
            json={"person_id": person_id},
            headers=_auth_headers(),
            timeout=60
        )
        print(f"[API] Update person: {r.json()}")
        return r.json()
    except Exception as e:
        print(f"[API] Update error: {e}")
        return None


def remove_person(person_id):
    """Remove a person from the embedding database and FAISS."""
    try:
        r = requests.delete(
            f"{FASTAPI_URL}/remove-person/{person_id}",
            headers=_auth_headers(),
            timeout=30
        )
        print(f"[API] Remove person: {r.json()}")
        return r.json()
    except Exception as e:
        print(f"[API] Remove error: {e}")
        return None


def sync_embeddings():
    """Request a full sync of embeddings from Supabase."""
    try:
        r = requests.post(
            f"{FASTAPI_URL}/sync",
            headers=_auth_headers(),
            timeout=120
        )
        print(f"[API] Sync: {r.json()}")
        return r.json()
    except Exception as e:
        print(f"[API] Sync error: {e}")
        return None


def check_health():
    """Check FastAPI health and FAISS readiness."""
    try:
        r = requests.get(f"{FASTAPI_URL}/health", headers=_auth_headers(), timeout=5)
        return r.json()
    except Exception as e:
        print(f"[API] Health check error: {e}")
        return None


def wait_for_ready(timeout=120):
    """Block until FastAPI reports FAISS is ready, or timeout."""
    import time
    start = time.time()
    while time.time() - start < timeout:
        health = check_health()
        if health and health.get("faiss_ready"):
            print(f"[API] FastAPI ready: {health}")
            return True
        print("[API] Waiting for FastAPI sync to complete...")
        time.sleep(3)
    print("[API] Timeout waiting for FastAPI readiness!")
    return False

def fetch_all_embeddings():
    """Fetch all active embeddings from FastAPI for startup recovery."""
    try:
        r = requests.get(f"{FASTAPI_URL}/sync/embeddings", headers=_auth_headers(), timeout=30)
        if r.status_code == 200:
            return r.json()
        else:
            print(f"[API] Failed to fetch embeddings: {r.status_code}")
            return None
    except Exception as e:
        print(f"[API] Fetch embeddings error: {e}")
        return None
