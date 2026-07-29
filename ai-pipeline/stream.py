import cv2
import time
import threading
import queue
from config import FRAME_RESOLUTION, MAX_FPS, STREAM_RECONNECT_FAILURE_THRESHOLD

import os
import logging

logger = logging.getLogger("pipeline")
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp|stimeout;5000000"

class CameraStream:
    def __init__(self, camera_id, url):
        self.camera_id = camera_id
        self.url       = url
        self.cap       = None
        self.running   = True
        self._lock     = threading.Lock()
        self._latest   = None
        self._ai_queue = queue.Queue(maxsize=1)

        self._connect()
        t = threading.Thread(target=self._reader, daemon=True)
        t.start()

    def _connect(self):
        if self.cap:
            self.cap.release()
        self.cap = cv2.VideoCapture(self.url)
        self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        if self.cap.isOpened():
            logger.info(f"[{self.camera_id}] Connected via TCP!")
        else:
            logger.error(f"[{self.camera_id}] Failed — check IP/WiFi")

    def _reader(self):
        interval  = 1.0 / MAX_FPS
        last_time = 0
        consecutive_failures = 0

        while self.running:
            if not self.cap or not self.cap.isOpened():
                time.sleep(2)
                self._connect()
                continue

            # Read continuously to drain the FFmpeg internal buffer (crucial for RTSP)
            # DO NOT sleep here, or the RTSP stream will queue up and cause macroblock errors!
            ret, frame = self.cap.read()
            if not ret or frame is None:
                consecutive_failures += 1
                if consecutive_failures % 30 == 0 and consecutive_failures < STREAM_RECONNECT_FAILURE_THRESHOLD:
                    logger.warning(f"[{self.camera_id}] Read failed ({consecutive_failures} consecutive)")
                
                if consecutive_failures >= STREAM_RECONNECT_FAILURE_THRESHOLD:
                    logger.error(f"[{self.camera_id}] Stream considered dead after {consecutive_failures} failures")
                    logger.info(f"[{self.camera_id}] Releasing VideoCapture")
                    if self.cap:
                        self.cap.release()
                        self.cap = None
                    logger.info(f"[{self.camera_id}] Attempting reconnect...")
                    self._connect()
                    if self.cap and self.cap.isOpened():
                        logger.info(f"[{self.camera_id}] Reconnected successfully")
                        consecutive_failures = 0
                    else:
                        logger.error(f"[{self.camera_id}] Reconnect failed, retrying in 2 seconds...")
                        time.sleep(2)
                else:
                    time.sleep(0.01)
                continue
                
            # Reset on successful read
            consecutive_failures = 0

            now = time.time()
            if now - last_time < interval:
                continue  # Drop frame to maintain AI FPS, but we successfully drained it from buffer!

            last_time = now

            frame = cv2.resize(frame, FRAME_RESOLUTION,
                               interpolation=cv2.INTER_LINEAR)

            # Display frame — always latest, never blocks
            with self._lock:
                self._latest = frame

            # AI queue — drop old, keep only newest
            while not self._ai_queue.empty():
                try:
                    self._ai_queue.get_nowait()
                except queue.Empty:
                    break
            try:
                self._ai_queue.put_nowait(frame)
            except queue.Full:
                pass

    def get_display_frame(self):
        with self._lock:
            f = self._latest
            return f.copy() if f is not None else None

    def get_ai_frame(self, timeout=0.01):
        try:
            return self._ai_queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def release(self):
        self.running = False
        time.sleep(0.2)
        if self.cap:
            self.cap.release()
        logger.info(f"[{self.camera_id}] Released")