"""
body_pipeline.py — Lightweight body features. Runs only when face missing.
"""
import cv2
import numpy as np


class BodyPipeline:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        print("Body pipeline ready!")

    def get_embedding(self, person_crop):
        try:
            if person_crop is None or person_crop.size == 0:
                return None
            h, w = person_crop.shape[:2]
            if w < 20 or h < 40:
                return None

            body = cv2.resize(person_crop, (64, 128),
                              interpolation=cv2.INTER_LINEAR)

            hsv    = cv2.cvtColor(body, cv2.COLOR_BGR2HSV)
            upper  = hsv[:64, :]
            lower  = hsv[64:, :]
            h_up   = cv2.calcHist([upper],[0,1],None,[18,16],
                                  [0,180,0,256]).flatten()
            h_lo   = cv2.calcHist([lower],[0,1],None,[18,16],
                                  [0,180,0,256]).flatten()
            gray   = cv2.cvtColor(body, cv2.COLOR_BGR2GRAY)
            gx     = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
            gy     = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
            mag    = cv2.magnitude(gx, gy)
            h_tex  = cv2.calcHist([mag.astype(np.uint8)],[0],None,
                                  [32],[0,256]).flatten()

            feat = np.concatenate([h_up, h_lo, h_tex])
            feat = feat[:256] if len(feat) >= 256 else \
                   np.pad(feat, (0, 256 - len(feat)))
            norm = np.linalg.norm(feat)
            if norm < 1e-6:
                return None
            return feat.astype(np.float32) / norm
        except Exception:
            return None