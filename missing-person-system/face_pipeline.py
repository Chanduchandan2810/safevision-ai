"""
face_pipeline.py — SCRFD + Quality Gate + ArcFace.
Singleton. det_size=320 for CPU speed (key optimization).
"""
import cv2
import numpy as np
from insightface.app import FaceAnalysis
from config import FACE_MIN_SIZE, FACE_MIN_BLUR, FACE_MIN_BRIGHT, FACE_MAX_BRIGHT


class FacePipeline:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        print("Loading InsightFace (SCRFD + ArcFace)...")
        self.app = FaceAnalysis(
            name="buffalo_s",
            providers=["CPUExecutionProvider"]
        )
        self.app.prepare(ctx_id=0, det_size=(640, 640))
        print("Face pipeline ready!")

    def _quality_gate(self, face_img):
        h, w = face_img.shape[:2]
        if w < FACE_MIN_SIZE or h < FACE_MIN_SIZE:
            return False
        gray = cv2.cvtColor(face_img, cv2.COLOR_BGR2GRAY)
        if cv2.Laplacian(gray, cv2.CV_64F).var() < FACE_MIN_BLUR:
            return False
        b = gray.mean()
        if b < FACE_MIN_BRIGHT or b > FACE_MAX_BRIGHT:
            return False
        return True

    def get_embedding(self, full_frame, box):
        """Returns 512-dim ArcFace embedding or None."""
        try:
            x1, y1, x2, y2 = box
            pw = x2 - x1
            ph = y2 - y1

            # Expand to capture head
            rx1 = max(0, x1 - int(pw * 0.25))
            ry1 = max(0, y1 - int(ph * 0.15))
            rx2 = min(full_frame.shape[1], x2 + int(pw * 0.25))
            ry2 = min(full_frame.shape[0], y1 + int(ph * 0.55))

            region = full_frame[ry1:ry2, rx1:rx2]
            if region.shape[0] < 30 or region.shape[1] < 30:
                return None

            # Upscale only if very small — max 200px wide (was 300, too slow)
            scale = max(1.0, 200.0 / region.shape[1])
            if scale > 1.0:
                region = cv2.resize(
                    region,
                    (int(region.shape[1] * scale),
                     int(region.shape[0] * scale)),
                    interpolation=cv2.INTER_LINEAR   # LINEAR not CUBIC = faster
                )

            faces = self.app.get(region)
            if not faces:
                return None

            best = max(faces, key=lambda f: f.det_score)
            if best.det_score < 0.45:
                return None

            bbox     = best.bbox.astype(int)
            face_img = region[
                max(0, bbox[1]):min(region.shape[0], bbox[3]),
                max(0, bbox[0]):min(region.shape[1], bbox[2])
            ]
            if face_img.size == 0:
                return None

            # 1. Pose/Angle Check
            # best.pose is [pitch, yaw, roll]
            pitch, yaw, roll = best.pose
            if abs(yaw) > 30 or abs(pitch) > 30:
                return None

            # 2. Size, Blur, Brightness Check
            if not self._quality_gate(face_img):
                return None

            return best.normed_embedding.astype(np.float32)

        except Exception:
            return None

    def get_embedding_from_bytes(self, image_bytes: bytes):
        """Returns 512-dim ArcFace embedding from image bytes (for FastAPI). Raises ValueError on failure."""
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("The uploaded image is invalid or corrupted.")
        
        faces = self.app.get(img)
        if not faces:
            raise ValueError("No face detected. Please upload a clear front-facing photo.")
        if len(faces) > 1:
            raise ValueError("Multiple faces detected. Please upload a photo containing only the missing person.")
            
        best = max(faces, key=lambda f: f.det_score)
        if best.det_score < 0.45:
            raise ValueError("Face detected but quality is too low. Please upload a clearer image.")
            
        return best.normed_embedding.astype(np.float32)