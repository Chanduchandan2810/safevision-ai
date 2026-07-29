# ======================= detector.py =======================
"""
detector.py — YOLOv11n optimized for CPU (FAST VERSION)
"""
import numpy as np
from ultralytics import YOLO
from config import YOLO_MODEL, YOLO_CONF, YOLO_CLASSES, yolo_lock


class PersonDetector:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        print("Loading YOLOv11n...")
        self.model = YOLO(YOLO_MODEL)

        # ✅ Warmup with REAL resolution (important for speed)
        dummy = np.zeros((540, 960, 3), dtype=np.uint8)
        with yolo_lock:
            self.model(dummy,
                       classes=YOLO_CLASSES,
                       conf=YOLO_CONF,
                       imgsz=320,
                       verbose=False)
        print("YOLOv11n ready!")

    def detect(self, frame):
        with yolo_lock:
            results = self.model(
                frame,
                classes=YOLO_CLASSES,
                conf=YOLO_CONF,
                imgsz=320,   # ✅ FAST inference
                verbose=False
            )

        persons = []
        for r in results:
            if r.boxes is None:
                continue
            for box in r.boxes:
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                conf = float(box.conf[0])

                # Filter tiny detections
                if (y2 - y1) < 40 or (x2 - x1) < 25:
                    continue

                persons.append({
                    "box": (x1, y1, x2, y2),
                    "conf": conf
                })

        return persons