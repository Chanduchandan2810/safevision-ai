import threading
import time
import requests
import logging
from datetime import datetime
import torch

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("heartbeat")

class HeartbeatEmitter:
    _instance = None
    
    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self, endpoint_url="http://127.0.0.1:8000/api/v1/system/heartbeat"):
        self.endpoint_url = endpoint_url
        self.running = True
        from config import PIPELINE_API_KEY
        self.session = requests.Session()
        self.session.headers.update({"Authorization": f"Bearer {PIPELINE_API_KEY}"})
        self.start_time = time.time()
        
        self.thread = threading.Thread(target=self._worker, daemon=True)
        self.thread.start()
        logger.info(f"Heartbeat emitter started, sending to {self.endpoint_url}")

    def _worker(self):
        # Allow time for modules to initialize
        time.sleep(2)
        
        # Lazy load modules to avoid circular imports if any, but since this runs in background it's fine
        from faiss_search import FaceSearchEngine
        from camera_manager import CameraManager
        
        while self.running:
            try:
                faiss_db = FaceSearchEngine.get_instance()
                cam_mgr = CameraManager.get_instance()
                
                payload = {
                    "pipeline_online": True,
                    "active_cameras": len(cam_mgr.active_cameras) if cam_mgr else 0,
                    "processing_fps": cam_mgr.get_average_fps() if hasattr(cam_mgr, 'get_average_fps') else 15.0,
                    "faiss_vector_count": faiss_db.total if faiss_db else 0,
                    "device": "GPU" if torch.cuda.is_available() else "CPU",
                    "uptime": time.time() - self.start_time,
                    "last_seen": datetime.utcnow().isoformat() + "Z"
                }
                
                resp = self.session.post(
                    self.endpoint_url,
                    json=payload,
                    timeout=2.0
                )
                resp.raise_for_status()
            except Exception as e:
                logger.debug(f"Failed to send heartbeat: {e}")
                
            time.sleep(5) # Send heartbeat every 5 seconds

    def stop(self):
        self.running = False
        self.thread.join()
