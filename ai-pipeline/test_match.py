from face_engine import FaceEngine
from faiss_search import FaceSearchEngine
import cv2

engine = FaceSearchEngine()
face   = FaceEngine()

# Test directly with your known photo
img = cv2.imread("known_faces/chandan.jpeg")  # change to your filename
embedding = face.get_embedding(img)

if embedding is None:
    print("ERROR: No face detected in your photo")
    print("Try a different photo — clear, front facing, good light")
else:
    result = engine.search(embedding)
    print(f"Confidence: {result['confidence']}%")
    print(f"Match found: {result['match_found']}")
    print(f"Name: {result['name']}")
    print("If confidence is high here but not on camera,")
    print("the live camera crop quality is the problem.")