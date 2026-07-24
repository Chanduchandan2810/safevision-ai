import logging
import os
from logging.handlers import RotatingFileHandler

LOGS_DIR = os.path.join(os.path.dirname(__file__), "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

# Format: 2026-07-11 21:45:18 | INFO | auth.py:verify_token:88 | message
LOG_FORMAT = "%(asctime)s | %(levelname)s | %(filename)s:%(funcName)s:%(lineno)d | %(message)s"
DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

def _setup_logger(name: str, log_file: str, max_mb: int, backup_count: int, level: int = logging.INFO) -> logging.Logger:
    logger = logging.getLogger(name)
    logger.setLevel(level)
    
    # Avoid duplicate handlers if setup is called multiple times
    if logger.handlers:
        return logger
        
    formatter = logging.Formatter(fmt=LOG_FORMAT, datefmt=DATE_FORMAT)
    
    # File handler
    file_path = os.path.join(LOGS_DIR, log_file)
    file_handler = RotatingFileHandler(
        file_path, 
        maxBytes=max_mb * 1024 * 1024, 
        backupCount=backup_count,
        encoding="utf-8"
    )
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    
    # Console handler
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)
    
    # Do not propagate to root logger
    logger.propagate = False
    
    return logger

# 1. Backend Logger: General app events
# Daily (~1 backup/day implies backupCount matches days), 10MB max, 30 days
backend_logger = _setup_logger("backend", "backend.log", max_mb=10, backup_count=30)

# 2. Security Logger: Auth, failed logins, role checks
# Daily, 10MB max, 90 days
security_logger = _setup_logger("security", "security.log", max_mb=10, backup_count=90)

# 3. Pipeline Logger: AI detections, embeddings, sync
# Daily, 50MB max, 14 days
pipeline_logger = _setup_logger("pipeline", "pipeline.log", max_mb=50, backup_count=14)

# 4. Audit Logger: Admin changes, deletions, approvals, role changes, resolved cases
# Daily, 10MB max, 180 days
audit_logger = _setup_logger("audit", "audit.log", max_mb=10, backup_count=180)
