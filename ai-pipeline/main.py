import cv2
import threading
import logging
import time
import os
from concurrent.futures import ThreadPoolExecutor

from config import (
    PROCESS_EVERY_N, MAX_ATTEMPTS,
    FACE_THRESHOLD, SNAPSHOTS_DIR, EMBEDDINGS_DIR,
    COLOR_MISSING, COLOR_CHECKING, COLOR_SCANNING, COLOR_TEXT,
    DEBUG_DISPLAY, INSTANT_MATCH_CONF, VOTE_WINDOW
)
from stream import CameraStream
from detector import PersonDetector
from tracker import PersonTracker
from face_pipeline import FacePipeline
from body_pipeline import BodyPipeline
from identity_engine import IdentityEngine
from faiss_search import FaceSearchEngine
from alert import AlertSystem
from camera_manager import CameraManager
from telemetry_emitter import TelemetryEmitter
from heartbeat_emitter import HeartbeatEmitter

logging.basicConfig(level=logging.INFO)
os.makedirs(SNAPSHOTS_DIR, exist_ok=True)
os.makedirs(EMBEDDINGS_DIR, exist_ok=True)

# Increased max_workers from 2 to 4
executor = ThreadPoolExecutor(max_workers=4)

print("=" * 55)
print("   MISSING PERSON DETECTION SYSTEM")
print("=" * 55)

detector = PersonDetector.get_instance()
face_eng = FacePipeline.get_instance()
body_eng = BodyPipeline.get_instance()
identity = IdentityEngine.get_instance()
faiss_db = FaceSearchEngine.get_instance()
alerter = AlertSystem.get_instance()
heartbeat = HeartbeatEmitter.get_instance()

print("=" * 55)
print("  Cameras:  Dynamic Supabase loading enabled")
print(f"  Database: {faiss_db.total} persons")
print("=" * 55)


def process_person(person, frame, tracker, cam_id, location):
    gid = person["global_id"]
    box = person["box"]

    if identity.is_confirmed(gid):
        # Check if this was re-triggered (person got closer)
        # If label was reset by tracker, re-run recognition
        current_label = tracker.get_label(gid)
        if current_label == "Scanning...":
            identity.reset_for_retry(gid)
        else:
            return

    attempt = identity.increment_attempt(gid)

    if attempt > MAX_ATTEMPTS:
        voted = identity.get_majority(gid)

        if voted:
            # voted is now a person_id (UUID), resolve name for display
            identity.confirm(gid, voted, None, None, cam_id)
            display_name = faiss_db.get_person_name(voted)
            tracker.set_label(gid, f"MISSING:{display_name}")
            return
        else:
            tracker.set_label(gid, "Unknown")
            print(f"\n[SKIPPED]\nReason:\nUnknown person\nNo database insert\n")
            identity.reset_for_retry(gid)
            # Do not return here. Let the system continue attempting recognition.

    face_emb = face_eng.get_embedding(frame, box)

    body_emb = None
    if face_emb is None:
        body_emb = body_eng.get_embedding(person["crop"])

    face_result = {"match": False, "person_id": None, "conf": 0.0}

    print("\n[DEBUG TRACE]")
    print("Face detected")
    print("↓")
    print("Embedding generated")
    print("↓")
    print("FAISS candidate:")

    if face_emb is not None:
        face_result = faiss_db.search(face_emb)

    conf = face_result["conf"]
    person_id = face_result.get("person_id")

    print(f"Person ID: {person_id}")
    print(f"Similarity: {conf}%")
    print(f"Threshold: {FACE_THRESHOLD * 100}%")
    print("↓")
    print("Identity decision:")
    
    # Temporal Voting & Instant Match
    is_match_candidate = face_result["match"] and conf >= FACE_THRESHOLD * 100
    
    is_match_decision = False
    
    if is_match_candidate and person_id:
        if conf >= INSTANT_MATCH_CONF * 100:
            # Instant match for high confidence!
            is_match_decision = True
        else:
            identity.add_vote(gid, person_id)
            
    if not is_match_decision:
        majority_person = identity.get_majority(gid)
        # We require the identity engine to have established a majority, 
        # and the current frame matches that majority.
        if majority_person and majority_person == person_id and is_match_candidate:
            votes = identity.votes.get(gid, [])
            if len(votes) >= VOTE_WINDOW and votes.count(majority_person) >= 2:
                is_match_decision = True

    if is_match_decision:
        identity.confirm(gid, person_id, face_emb, body_emb, cam_id)

        # Resolve human-readable name for display and Telegram
        person_name = faiss_db.get_person_name(person_id)
        tracker.set_label(gid, f"MISSING:{person_name} {conf:.0f}%")

        print(f"\n{'!' * 50}")
        print(f"  MISSING PERSON: {person_name} ({person_id[:8]}...)  conf={conf}%  cam={cam_id}")
        print(f"{'!' * 50}\n")

        alerter.send(person_id, person_name, conf, cam_id, location, frame, gid)

    else:
        tracker.set_label(
            gid,
            f"Checking {conf:.0f}% ({attempt}/{MAX_ATTEMPTS})"
        )
        tracker.unmark(gid)

from urllib.parse import quote

def run_camera(cam_id, cam_cfg, stop_event):
    # AI pipeline now reads from the original high-quality MJPEG/RTSP stream directly
    stream = CameraStream(cam_id, cam_cfg["url"])
    tracker = PersonTracker(cam_id)
    location = cam_cfg["location"]

    frame_count = 0
    persons = []

    time.sleep(1.5)
    print(f"[{cam_id}] Running. Press Q to stop.")

    # ── AI processing runs in separate thread ─────────────
    def ai_loop():
        nonlocal persons, frame_count

        ai_count = 0

        while not stop_event.is_set():
            ai_frame = stream.get_ai_frame(timeout=0.1)

            if ai_frame is None:
                continue

            ai_count += 1

            if ai_count % PROCESS_EVERY_N != 0:
                continue

            boxes = detector.detect(ai_frame)
            persons = tracker.update(boxes, ai_frame)

            for person in persons:
                gid = person["global_id"]
                confirmed = identity.get_confirmed(gid)

                # Telemetry
                TelemetryEmitter.get_instance().emit({
                    "camera_id": cam_id,
                    "track_id": gid,
                    "bbox": person["box"],
                    "status": "tracking",
                    "name": confirmed if confirmed and confirmed != "Unknown" else None,
                    "confidence": 1.0,
                    "timestamp": time.time()
                })

                # Only skip if REAL person confirmed — not Unknown
                if confirmed and confirmed != "Unknown":
                    tracker.set_label(gid, f"MISSING:{confirmed}")
                    continue

                # Allow retry if label was reset (person got closer)
                if person["is_new"]:
                    tracker.mark_processed(gid)  # Synchronous lock to prevent concurrent thread submissions
                    executor.submit(
                        process_person,
                        person,
                        ai_frame.copy(),
                        tracker,
                        cam_id,
                        location
                    )

    # Start AI thread separately — does NOT block display
    ai_t = threading.Thread(target=ai_loop, daemon=True)
    ai_t.start()

    # ── Display loop — runs at full speed, never blocked ───
    try:
        while not stop_event.is_set():
            display_frame = stream.get_display_frame()
    
            if display_frame is None:
                time.sleep(0.005)
                continue
    
            frame_count += 1
    
            # Draw boxes from latest persons list
            for person in persons:
                x1, y1, x2, y2 = person["box"]
                gid = person["global_id"]
                label = tracker.get_label(gid)
    
                color = (
                    COLOR_MISSING if "MISSING" in label else
                    COLOR_CHECKING if "Checking" in label else
                    COLOR_SCANNING
                )
    
                cv2.rectangle(
                    display_frame,
                    (x1, y1),
                    (x2, y2),
                    color,
                    2
                )
    
                (lw, lh), _ = cv2.getTextSize(
                    label,
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    1
                )
    
                cv2.rectangle(
                    display_frame,
                    (x1, y1 - lh - 6),
                    (x1 + lw + 4, y1),
                    color,
                    -1
                )
    
                cv2.putText(
                    display_frame,
                    label,
                    (x1 + 2, y1 - 4),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    COLOR_TEXT,
                    1
                )
    
            cv2.putText(
                display_frame,
                f"{cam_id} | Persons:{len(persons)} | DB:{faiss_db.total}",
                (10, 25),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (0, 255, 255),
                2
            )
    
            if DEBUG_DISPLAY:
                cv2.imshow(f"Camera — {cam_id}", display_frame)
                if cv2.waitKey(1) & 0xFF == ord('q'):
                    break
            else:
                # Yield thread execution
                time.sleep(0.01)
    finally:
        # Guarantee resource release when thread exits (e.g. on stop_event)
        stream.release()
        if DEBUG_DISPLAY:
            cv2.destroyWindow(f"Camera — {cam_id}")


if __name__ == "__main__":
    # Wait for FastAPI to finish syncing FAISS before starting cameras
    try:
        from api_client import wait_for_ready, fetch_all_embeddings
        print("\nWaiting for FastAPI sync to complete...")
        if wait_for_ready(timeout=120):
            print("Clearing stale vectors and recognition cache before rebuild...")
            faiss_db.manager.clear()
            identity.clear()

            print("Fetching all embeddings for startup recovery...")
            embeddings_data = fetch_all_embeddings()
            if embeddings_data is not None:
                faiss_db.manager.build_from_entries(embeddings_data, save_to_disk=False)
                print(f"\n[STARTUP]\nDownloaded:\n{len(embeddings_data)} embeddings\nBuilt:\n{faiss_db.total} vectors\nReady\n")
            else:
                print("Startup recovery failed: no embeddings retrieved.")
        else:
            print("WARNING: FastAPI not ready. Starting anyway with current FAISS index.")
    except ImportError:
        print("WARNING: api_client not available, skipping readiness check.")
    except Exception as e:
        print(f"WARNING: Readiness check failed ({e}), starting anyway.")

    try:
        from config import SYNC_SERVER_PORT
        from sync_server import start_sync_server
        start_sync_server(port=SYNC_SERVER_PORT)
    except Exception as e:
        print(f"Failed to start sync server: {e}")


    from camera_manager import CameraManager
    cm = CameraManager.get_instance(run_camera_fn=run_camera)
    
    print("\nStarting Camera Manager and syncing active cameras...")
    cm.load_startup_cameras()

    print(f"\nSystem running — Dynamic Camera Management active.")

    try:
        # Keep the main thread alive so daemon threads can run
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping all cameras...")
        cm.stop_all()
        print("Stopped.")