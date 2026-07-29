import numpy as np
import faiss

print("Testing FAISS logic")

# Dummy embedding
embedding = [0.1] * 512
embedding_np = np.array(embedding, dtype=np.float32)
embedding_np = embedding_np / np.linalg.norm(embedding_np)
embedding = embedding_np.tolist()

# Add to FAISS
dim = 512
index = faiss.IndexFlatIP(dim)
person_ids = ["test_person_1"]

vec = np.array([embedding], dtype=np.float32)
faiss.normalize_L2(vec)
index.add(vec)

# Search
threshold = 0.65
dists, idxs = index.search(vec, 1)

print("dists:", dists)
print("idxs:", idxs)
conf = float(dists[0][0]) * 100
print("conf:", conf)
print("threshold * 100:", threshold * 100)

matched = conf >= threshold * 100
print("matched:", matched)

print("main.py check:")
face_result = {"match": matched, "person_id": person_ids[0], "conf": conf}
FACE_THRESHOLD = 0.65
is_match_decision = face_result["match"] and conf >= FACE_THRESHOLD * 100
print("is_match_decision:", is_match_decision)
