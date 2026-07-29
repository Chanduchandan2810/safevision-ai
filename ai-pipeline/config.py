import threading

DEBUG_DISPLAY = False

import os

FASTAPI_URL        = os.getenv("FASTAPI_URL", "http://127.0.0.1:8000")
SYNC_SERVER_URL    = os.getenv("SYNC_SERVER_URL", "http://127.0.0.1:8001")
SYNC_SERVER_PORT   = int(os.getenv("SYNC_SERVER_PORT", "8001"))
PIPELINE_API_KEY   = os.getenv("PIPELINE_API_KEY", "2d133c0f07b50080a3eb4ce8b9b7eea7cd4dd5b121031c48d8dff7baf497b491")

SESSION_ID         = os.getenv("SESSION_ID", "001")

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "8688561414:AAF0XmOWlyOwKSH9bgSXyBiRTRfok0W63oU")
TELEGRAM_CHAT_ID   = os.getenv("TELEGRAM_CHAT_ID", "7086549902") 

ALERT_COOLDOWN_SEC = 300  # 5 minutes for Telegram Alerts
DETECTION_COOLDOWN_SEC = 30  # 30 seconds for FastAPI Database Inserts
CONFIDENCE_IMPROVEMENT_THRESHOLD = 5.0  # 5.0% improvement overrides cooldown

# ── DETECTION — tuned for CPU speed ───────────────────────────
YOLO_MODEL       = "yolo11n.pt"
YOLO_CONF        = 0.45
YOLO_CLASSES     = [0]
PROCESS_EVERY_N  = 1        # run AI every frame (at AI_TRACKING_FPS)
MAX_FPS          = 20       # read camera at 20 FPS for AI queue
FRAME_RESOLUTION = (640, 360)   # smaller = much faster display
STREAM_RECONNECT_FAILURE_THRESHOLD = 100  # consecutive failed reads before reconnect

REID_MODEL = "osnet_x0_25_msmt17.pt"

# ── FACE QUALITY GATE ─────────────────────────────────────────
FACE_MIN_SIZE   = 40
FACE_MIN_BLUR   = 20        # relaxed for motion blur in crowd
FACE_MIN_BRIGHT = 30
FACE_MAX_BRIGHT = 255
FACE_MAX_ANGLE  = 45        # relaxed for walking people

# ── IDENTITY ENGINE ───────────────────────────────────────────
FACE_THRESHOLD  = 0.45
BODY_THRESHOLD  = 0.55
FACE_WEIGHT     = 0.70
BODY_WEIGHT     = 0.30
VOTE_WINDOW     = 2         # reduced from 3 for faster alerts
MAX_ATTEMPTS    = 5
INSTANT_MATCH_CONF = 0.85   # confidence threshold for skipping voting

# ── BUFFER ────────────────────────────────────────────────────
BUFFER_MAX_SIZE = 500
BUFFER_TTL_SEC  = 600

import os
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ── PATHS ─────────────────────────────────────────────────────
KNOWN_FACES_DIR = os.path.join(BASE_DIR, "known_faces")
EMBEDDINGS_DIR  = os.path.join(BASE_DIR, "embeddings")
SNAPSHOTS_DIR   = os.path.join(BASE_DIR, "snapshots")
FACE_DB_PATH    = os.path.join(BASE_DIR, "embeddings/face_database.json")
LOG_FILE        = os.path.join(BASE_DIR, "embeddings/detection_log.json")
FAISS_INDEX_DIR = os.path.join(BASE_DIR, "faiss_data")

# ── DISPLAY COLORS (BGR) ──────────────────────────────────────
COLOR_MISSING  = (0, 0, 255)
COLOR_CHECKING = (0, 165, 255)
COLOR_SCANNING = (0, 255, 255)
COLOR_TEXT     = (255, 255, 255)

# ── LOCKS ─────────────────────────────────────────────────────
yolo_lock   = threading.Lock()
faiss_lock  = threading.Lock()
buffer_lock = threading.Lock()
alert_lock  = threading.Lock()