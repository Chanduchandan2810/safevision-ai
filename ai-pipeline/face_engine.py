import torch
import numpy as np
import cv2
import os
import json
from facenet_pytorch import MTCNN, InceptionResnetV1

class FaceEngine:
    def __init__(self):
        print("Loading FaceNet-PyTorch (MTCNN + InceptionResnet)...")
        self.device = torch.device("cpu")

        # MTCNN = face detector (much better than opencv/ssd)
        self.mtcnn = MTCNN(
            image_size=160,
            margin=20,
            min_face_size=20,       # detect small/distant faces
            thresholds=[0.6, 0.7, 0.7],
            factor=0.709,
            keep_all=False,         # return best face only
            device=self.device
        )

        # InceptionResnetV1 = face recognition
        # pretrained on VGGFace2 dataset
        self.resnet = InceptionResnetV1(
            pretrained="vggface2"
        ).eval().to(self.device)

        print("FaceNet ready!")

    def get_embedding_from_frame(self, full_frame, box):
        """
        Detects face in expanded region around person box.
        Returns 512-dim embedding or None.
        """
        try:
            x1, y1, x2, y2 = box
            pw = x2 - x1
            ph = y2 - y1

            # Expand region to capture full head
            rx1 = max(0, x1 - int(pw * 0.4))
            ry1 = max(0, y1 - int(ph * 0.3))
            rx2 = min(full_frame.shape[1], x2 + int(pw * 0.4))
            ry2 = min(full_frame.shape[0], y1 + int(ph * 0.6))

            region = full_frame[ry1:ry2, rx1:rx2]

            if region.shape[0] < 40 or region.shape[1] < 40:
                return None

            # Upscale for better detection
            scale = max(1.0, 300.0 / region.shape[1])
            if scale > 1.0:
                region = cv2.resize(
                    region,
                    (int(region.shape[1]*scale),
                     int(region.shape[0]*scale)),
                    interpolation=cv2.INTER_CUBIC
                )

            # Convert BGR to RGB for PyTorch
            region_rgb = cv2.cvtColor(region, cv2.COLOR_BGR2RGB)

            # MTCNN detects and aligns face
            face_tensor = self.mtcnn(region_rgb)

            if face_tensor is None:
                return None

            print(f"  FACE DETECTED (MTCNN)")

            # Get 512-dim embedding
            with torch.no_grad():
                embedding = self.resnet(
                    face_tensor.unsqueeze(0).to(self.device)
                )

            emb = embedding[0].numpy()
            # Normalize
            emb = emb / (np.linalg.norm(emb) + 1e-6)
            return emb

        except Exception as e:
            return None

    def get_embedding(self, person_crop):
        """Legacy compatibility"""
        h, w = person_crop.shape[:2]
        return self.get_embedding_from_frame(
            person_crop, (0, 0, w, h)
        )


def build_database():
    """Build face database using MTCNN + FaceNet"""
    print("Loading FaceNet for database building...")

    device = torch.device("cpu")
    mtcnn  = MTCNN(
        image_size=160, margin=20,
        min_face_size=20, keep_all=False,
        device=device
    )
    resnet = InceptionResnetV1(
        pretrained="vggface2"
    ).eval().to(device)

    database  = []
    failed    = []
    known_dir = "known_faces"
    save_dir  = "embeddings"

    if not os.path.exists(known_dir):
        print(f"ERROR: '{known_dir}' folder not found.")
        return

    photos = [f for f in os.listdir(known_dir)
              if f.lower().endswith(('.jpg','.jpeg','.png'))]

    if not photos:
        print("No photos in known_faces/")
        return

    print(f"Found {len(photos)} photos. Processing...")
    print("-" * 40)

    for filename in photos:
        name     = os.path.splitext(filename)[0]
        name     = name.replace("_"," ").replace("-"," ").title()
        filepath = os.path.join(known_dir, filename)
        img_bgr  = cv2.imread(filepath)

        if img_bgr is None:
            print(f"  SKIP: Cannot read {filename}")
            failed.append(filename)
            continue

        print(f"  Processing: {name}...")

        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        face    = mtcnn(img_rgb)

        if face is None:
            print(f"  FAILED: No face in {filename}")
            failed.append(filename)
            continue

        with torch.no_grad():
            emb = resnet(face.unsqueeze(0).to(device))

        emb_np = emb[0].numpy()
        emb_np = emb_np / (np.linalg.norm(emb_np) + 1e-6)

        database.append({
            "name":      name,
            "filename":  filename,
            "embedding": emb_np.tolist()
        })
        print(f"  SUCCESS: {name}")

    print("-" * 40)
    if not database:
        print("No embeddings generated.")
        return

    os.makedirs(save_dir, exist_ok=True)
    out = os.path.join(save_dir, "face_database.json")
    with open(out, "w") as f:
        json.dump(database, f, indent=2)

    print(f"Database saved: {len(database)} persons")
    print(f"File: {out}")


if __name__ == "__main__":
    build_database()