import cv2
import numpy as np
import insightface

app = insightface.app.FaceAnalysis(name="buffalo_s", allowed_modules=["detection", "recognition"])
app.prepare(ctx_id=-1, det_size=(640, 640))

# Create dummy image
img = np.random.randint(0, 255, (640, 640, 3), dtype=np.uint8)

try:
    faces = app.get(img)
    if faces:
        best = max(faces, key=lambda f: f.det_score)
        print("Embedding:", best.normed_embedding[:5])
        print("Shape:", best.normed_embedding.shape)
        print("Norm:", np.linalg.norm(best.normed_embedding))
    else:
        print("No faces found in random noise.")
except Exception as e:
    print("Error:", e)

# DEPRECATED: This file is obsolete and replaced by face_pipeline.py and FastAPI.
