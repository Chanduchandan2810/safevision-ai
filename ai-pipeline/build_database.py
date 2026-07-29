"""
build_database.py — Run ONCE before main.py.
"""
import os, cv2, json
from insightface.app import FaceAnalysis
from config import KNOWN_FACES_DIR, EMBEDDINGS_DIR, FACE_DB_PATH


def build():
    print("Loading InsightFace...")
    app = FaceAnalysis(name="buffalo_s",
                       providers=["CPUExecutionProvider"])
    app.prepare(ctx_id=0, det_size=(640, 640))

    photos = [f for f in os.listdir(KNOWN_FACES_DIR)
              if f.lower().endswith(('.jpg','.jpeg','.png'))]
    if not photos:
        print("No photos in known_faces/")
        return

    print(f"Found {len(photos)} photos.")
    print("-" * 40)
    database, failed = [], []

    for filename in sorted(photos):
        base  = os.path.splitext(filename)[0]
        name  = ''.join([c for c in base if not c.isdigit()])
        name  = name.replace("_"," ").replace("-"," ").strip().title()
        img   = cv2.imread(os.path.join(KNOWN_FACES_DIR, filename))
        if img is None:
            print(f"  SKIP: {filename}")
            failed.append(filename)
            continue
        print(f"  Processing: {name}...")
        faces = app.get(img)
        if not faces:
            print(f"  FAILED: No face in {filename}")
            failed.append(filename)
            continue
        best = max(faces, key=lambda f: f.det_score)
        database.append({"name": name, "filename": filename,
                         "embedding": best.normed_embedding.tolist()})
        print(f"  SUCCESS: {name} (score={best.det_score:.2f})")

    print("-" * 40)
    if not database:
        print("No embeddings generated.")
        return

    os.makedirs(EMBEDDINGS_DIR, exist_ok=True)
    with open(FACE_DB_PATH, "w") as f:
        json.dump(database, f, indent=2)

    print(f"Saved: {len(database)} persons → {FACE_DB_PATH}")
    if failed:
        print(f"Failed: {failed}")
    print("\nNow run: python main.py")

if __name__ == "__main__":
    build()
# DEPRECATED: This file is obsolete and replaced by face_pipeline.py and FastAPI.
