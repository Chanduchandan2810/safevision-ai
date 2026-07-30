"""
tracker.py — BoT-SORT per camera. Session-aware global IDs.
"""
import numpy as np
from pathlib import Path
from boxmot import BoTSORT
from config import REID_MODEL, SESSION_ID


class PersonTracker:
    def __init__(self, camera_id):
        self.camera_id = camera_id
        self.session_id = SESSION_ID
        self.processed = set()
        self.labels = {}
        self.last_box_area = {}   # ← ADD THIS LINE

        print(f"[{camera_id}] Loading BoT-SORT...")
        self.tracker = BoTSORT(
            model_weights=Path(REID_MODEL),
            device="cpu",
            fp16=False,
            cmc_method="sparseOptFlow",  # Sparse Optical Flow is lightweight and doesn't fail on static CCTV
        )
        print(f"[{camera_id}] Tracker ready!")

    def make_global_id(self, track_id):
        return f"{self.camera_id}_{track_id}_{self.session_id}"

    def update(self, detections, frame):
        if not detections:
            try:
                self.tracker.update(np.empty((0, 6)), frame)
            except Exception:
                pass
            return []

        dets = np.array([
            [*d["box"], d["conf"], 0]
            for d in detections
        ], dtype=np.float32)

        try:
            tracks = self.tracker.update(dets, frame)
        except Exception as e:
            print(f"[{self.camera_id}] Tracker error: {e}")
            return []

        if tracks is None or len(tracks) == 0:
            return []

        results = []
        for track in tracks:
            if len(track) < 5:
                continue

            x1, y1, x2, y2 = map(int, track[:4])
            track_id = int(track[4])
            conf = float(track[5]) if len(track) > 5 else 0.9
            global_id = self.make_global_id(track_id)

            crop = frame[
                max(0, y1):min(frame.shape[0], y2),
                max(0, x1):min(frame.shape[1], x2)
            ]

            current_box_area = (x2 - x1) * (y2 - y1)

            is_new = global_id not in self.processed

            # Store current area for next frame comparison
            self.last_box_area[global_id] = current_box_area

            results.append({
                "track_id": track_id,
                "global_id": global_id,
                "box": (x1, y1, x2, y2),
                "crop": crop,
                "conf": conf,
                "is_new": is_new,
                "label": self.labels.get(global_id, "Scanning..."),
            })

        return results

    def mark_processed(self, gid):
        self.processed.add(gid)

    def unmark(self, gid):
        self.processed.discard(gid)

    def set_label(self, gid, label):
        self.labels[gid] = label

    def get_label(self, gid):
        return self.labels.get(gid, "Scanning...")