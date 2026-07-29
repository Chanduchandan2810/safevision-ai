"""
embedding_service.py — Generates face embeddings from images.

Evolved from build_database.py. Reuses the same InsightFace/ArcFace
(buffalo_s) model and embedding logic.

Supports three input modes:
  1. Local file path (for testing/migration)
  2. Image bytes (for production — used by FastAPI)
  3. Image URL (downloads and processes)

Does NOT modify FAISS directly — returns embeddings for the caller
to store in person_embeddings table and/or FAISS.
"""

import os
import cv2
import numpy as np
from insightface.app import FaceAnalysis


class EmbeddingService:
    """Singleton embedding generator using InsightFace buffalo_s."""

    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        print("[EmbeddingService] Loading InsightFace (buffalo_s)...")
        self.app = FaceAnalysis(
            name="buffalo_s",
            allowed_modules=["detection", "recognition"],
            providers=["CPUExecutionProvider"]
        )
        # High-res detection for database building (better than runtime's 160x160)
        self.app.prepare(ctx_id=-1, det_size=(640, 640))
        print("[EmbeddingService] Ready.")

    def generate_from_path(self, file_path):
        """
        Generate embedding from a local image file.
        Returns: list of 512-dim float arrays (one per face found), or empty list.
        """
        img = cv2.imread(file_path)
        if img is None:
            print(f"[EmbeddingService] Cannot read: {file_path}")
            return []
        return self._extract_embeddings(img)

    def generate_from_bytes(self, image_bytes):
        """
        Generate embedding from raw image bytes.
        Returns: list of 512-dim float arrays (one per face found), or empty list.
        """
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            print("[EmbeddingService] Cannot decode image bytes")
            return []
        return self._extract_embeddings(img)

    def generate_from_url(self, image_url):
        """
        Download image from URL and generate embedding.
        Returns: list of 512-dim float arrays (one per face found), or empty list.
        """
        try:
            import httpx
            response = httpx.get(image_url, timeout=30)
            response.raise_for_status()
            return self.generate_from_bytes(response.content)
        except Exception as e:
            print(f"[EmbeddingService] URL download failed: {e}")
            return []

    def _extract_embeddings(self, img):
        """
        Extract face embeddings from a numpy BGR image.
        Returns only the single best face (highest det_score).
        """
        faces = self.app.get(img)
        if not faces:
            return []

        # Take the best face only
        best = max(faces, key=lambda f: f.det_score)
        if best.det_score < 0.45:
            return []

        embedding = best.normed_embedding.astype(np.float32).tolist()
        return [embedding]


# ── Legacy compatibility: standalone build from local files ────

def build_from_local_files(known_faces_dir, person_id_map=None):
    """
    Build embeddings from local files in known_faces/ directory.
    
    Args:
        known_faces_dir: Path to directory with face photos
        person_id_map: Optional dict mapping filename → person_id UUID
                       If None, uses cleaned filename as identifier (legacy mode)
    
    Returns: list of {"person_id": str, "embedding": list[float], "filename": str}
    """
    service = EmbeddingService.get_instance()

    photos = [f for f in os.listdir(known_faces_dir)
              if f.lower().endswith(('.jpg', '.jpeg', '.png'))]

    if not photos:
        print(f"No photos in {known_faces_dir}")
        return []

    results = []
    for filename in sorted(photos):
        filepath = os.path.join(known_faces_dir, filename)
        embeddings = service.generate_from_path(filepath)

        if not embeddings:
            print(f"  SKIP: {filename} (no face)")
            continue

        # Determine identifier
        if person_id_map and filename in person_id_map:
            person_id = person_id_map[filename]
        else:
            # Legacy: derive name from filename
            base = os.path.splitext(filename)[0]
            person_id = ''.join([c for c in base if not c.isdigit()])
            person_id = person_id.replace("_", " ").replace("-", " ").strip().title()

        results.append({
            "person_id": person_id,
            "embedding": embeddings[0],
            "filename": filename
        })
        print(f"  SUCCESS: {person_id} from {filename}")

    print(f"Generated {len(results)} embeddings from {len(photos)} photos")
    return results


if __name__ == "__main__":
    # Quick test
    from config import KNOWN_FACES_DIR
    results = build_from_local_files(KNOWN_FACES_DIR)
    for r in results:
        pid = r["person_id"]
        dim = len(r["embedding"])
        print(f"  {pid}: {dim}-dim embedding")

# DEPRECATED: This file is obsolete and replaced by face_pipeline.py and FastAPI.
