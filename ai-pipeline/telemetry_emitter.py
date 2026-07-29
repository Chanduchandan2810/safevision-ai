import threading
import queue
import time
import requests
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("telemetry")

class TelemetryEmitter:
    _instance = None
    
    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self, endpoint_url="http://127.0.0.1:8000/api/pipeline/telemetry/ingest"):
        self.endpoint_url = endpoint_url
        self.queue = queue.Queue(maxsize=1000)
        self.running = True
        from config import PIPELINE_API_KEY
        self.session = requests.Session()
        self.session.headers.update({"Authorization": f"Bearer {PIPELINE_API_KEY}"})
        self.thread = threading.Thread(target=self._worker, daemon=True)
        self.thread.start()
        logger.info(f"Telemetry emitter started, sending to {self.endpoint_url}")

    def emit(self, event: dict):
        """
        Enqueues an event: {camera_id, track_id, bbox, person_id, identity, confidence, timestamp}
        Does not block. If queue is full, drops the oldest to keep realtime.
        """
        if self.queue.full():
            try:
                self.queue.get_nowait()
            except queue.Empty:
                pass
                
        self.queue.put(event)

    def _worker(self):
        while self.running:
            batch = []
            # Try to drain the queue up to 50 items
            while len(batch) < 50:
                try:
                    event = self.queue.get(timeout=0.05)
                    batch.append(event)
                except queue.Empty:
                    break
            
            if batch:
                try:
                    # Send batch
                    resp = self.session.post(
                        self.endpoint_url, 
                        json={"events": batch}, 
                        timeout=1.0
                    )
                    resp.raise_for_status()
                except Exception as e:
                    logger.debug(f"Telemetry drop: {e}")
                    
    def stop(self):
        self.running = False
        self.thread.join()
