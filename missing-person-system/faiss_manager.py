"""
faiss_manager.py — FAISS Index Persistence & Incremental Management

Handles saving/loading FAISS indexes to disk and maintaining
a parallel mapping of FAISS vector positions → person UUIDs and embedding UUIDs.
"""

import os
import json
import faiss
import numpy as np
import threading
from config import FAISS_INDEX_DIR, faiss_lock


class FAISSManager:
    """Manages FAISS index persistence and incremental updates."""

    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        self.dim = 512
        self.index = None
        self.person_ids = []        # parallel list: person_ids[faiss_idx] → person UUID
        self.embedding_ids = []     # parallel list: embedding_ids[faiss_idx] → embedding UUID
        self.person_names = {}      # person_id → full_name (for Telegram messages)
        self._lock = threading.Lock()

        self._index_path = os.path.join(FAISS_INDEX_DIR, "faiss.index")
        self._meta_path = os.path.join(FAISS_INDEX_DIR, "metadata.json")

        os.makedirs(FAISS_INDEX_DIR, exist_ok=True)

    def clear(self):
        """Clear all in-memory FAISS data."""
        with self._lock:
            self.index = faiss.IndexFlatIP(self.dim)
            self.person_ids = []
            self.embedding_ids = []
            self.person_names = {}
            self.save()
            print("[FAISSManager] Completely cleared FAISS index and mappings.")

    # ── Build / Rebuild ────────────────────────────────────────

    def build_from_entries(self, entries, save_to_disk=True):
        """
        Build FAISS index from a list of entries.
        Each entry: {"person_id": str, "embedding_id": str, "embedding_vector": list[float], "person_name": str}
        """
        with self._lock:
            self.person_ids = []
            self.embedding_ids = []
            self.person_names = {}

            if not entries:
                self.index = faiss.IndexFlatIP(self.dim)
                if save_to_disk:
                    self.save()
                return

            embeddings = []
            for e in entries:
                pid = e["person_id"]
                eid = e.get("embedding_id", "legacy_id")
                self.person_ids.append(pid)
                self.embedding_ids.append(eid)
                if "person_name" in e and e["person_name"]:
                    self.person_names[pid] = e["person_name"]
                embeddings.append(e["embedding_vector"])

            matrix = np.array(embeddings, dtype=np.float32)
            faiss.normalize_L2(matrix)

            n = len(matrix)
            if n >= 256:
                nlist = min(64, n // 4)
                quantizer = faiss.IndexFlatIP(self.dim)
                self.index = faiss.IndexIVFFlat(quantizer, self.dim, nlist,
                                                 faiss.METRIC_INNER_PRODUCT)
                self.index.train(matrix)
                self.index.nprobe = 8
            else:
                self.index = faiss.IndexFlatIP(self.dim)

            self.index.add(matrix)
            if save_to_disk:
                self.save()

        print(f"[FAISSManager] Built index with {n} vectors for "
              f"{len(set(self.person_ids))} persons")

    # ── Incremental Operations ─────────────────────────────────

    def add_embedding(self, person_id, embedding_id, embedding, person_name=None, save_to_disk=True):
        """Add a single embedding to the index."""
        with self._lock:
            vec = np.array([embedding], dtype=np.float32)
            faiss.normalize_L2(vec)

            if self.index is None:
                self.index = faiss.IndexFlatIP(self.dim)

            self.index.add(vec)
            self.person_ids.append(person_id)
            self.embedding_ids.append(embedding_id)
            if person_name:
                self.person_names[person_id] = person_name

            if save_to_disk:
                self.save()

    def remove_embedding(self, embedding_id, save_to_disk=True):
        """
        Remove a specific embedding from the index (e.g. when one photo is deleted).
        """
        with self._lock:
            if self.index is None or self.index.ntotal == 0:
                return

            keep_mask = [eid != embedding_id for eid in self.embedding_ids]
            self._rebuild_index_with_mask(keep_mask)

            if save_to_disk:
                self.save()

        print(f"[FAISSManager] Removed embedding {embedding_id}, "
              f"{self.index.ntotal} vectors remain")

    def remove_person(self, person_id, save_to_disk=True):
        """
        Remove all vectors for a given person_id.
        """
        with self._lock:
            if self.index is None or self.index.ntotal == 0:
                return

            keep_mask = [pid != person_id for pid in self.person_ids]
            if all(keep_mask):
                return  # Nothing to remove
            
            self._rebuild_index_with_mask(keep_mask)
            self.person_names.pop(person_id, None)

            if save_to_disk:
                self.save()

        print(f"[FAISSManager] Removed person {person_id}, "
              f"{self.index.ntotal} vectors remain")

    def _rebuild_index_with_mask(self, keep_mask):
        """Internal helper to rebuild the FAISS index from kept vectors."""
        n = self.index.ntotal
        if n == 0:
            return
            
        all_vectors = np.zeros((n, self.dim), dtype=np.float32)
        for i in range(n):
            all_vectors[i] = self.index.reconstruct(i)

        kept_vectors = all_vectors[keep_mask]
        kept_person_ids = [pid for pid, keep in zip(self.person_ids, keep_mask) if keep]
        kept_embedding_ids = [eid for eid, keep in zip(self.embedding_ids, keep_mask) if keep]

        # Rebuild index
        self.index = faiss.IndexFlatIP(self.dim)
        if len(kept_vectors) > 0:
            self.index.add(kept_vectors)

        self.person_ids = kept_person_ids
        self.embedding_ids = kept_embedding_ids
        self.save()

    # ── Search ─────────────────────────────────────────────────

    def search(self, embedding, threshold=0.65):
        """
        Search for the nearest match.
        Returns: {"match": bool, "person_id": str|None, "conf": float}
        """
        with self._lock:
            if self.index is None or self.index.ntotal == 0:
                return {"match": False, "person_id": None, "conf": 0.0}

            vec = np.array([embedding], dtype=np.float32)
            faiss.normalize_L2(vec)

            dists, idxs = self.index.search(vec, 1)
            conf = float(dists[0][0]) * 100
            idx = int(idxs[0][0])

            if idx < 0 or idx >= len(self.person_ids):
                return {"match": False, "person_id": None, "conf": 0.0}

            person_id = self.person_ids[idx]
            matched = conf >= threshold * 100

            return {
                "match": matched,
                "person_id": person_id,
                "conf": conf
            }

    def get_person_name(self, person_id):
        """Get cached person name for Telegram messages."""
        return self.person_names.get(person_id, "Unknown")

    # ── Persistence ────────────────────────────────────────────

    def save(self):
        """Save FAISS index and metadata to disk."""
        try:
            if self.index is not None:
                faiss.write_index(self.index, self._index_path)

            meta = {
                "person_ids": self.person_ids,
                "embedding_ids": self.embedding_ids,
                "person_names": self.person_names,
                "total_vectors": self.index.ntotal if self.index else 0
            }
            with open(self._meta_path, "w") as f:
                json.dump(meta, f)
        except Exception as e:
            print(f"[FAISSManager] Save error: {e}")

    def load(self):
        """Load FAISS index and metadata from disk."""
        try:
            if os.path.exists(self._index_path) and os.path.exists(self._meta_path):
                self.index = faiss.read_index(self._index_path)
                with open(self._meta_path, "r") as f:
                    meta = json.load(f)
                self.person_ids = meta.get("person_ids", [])
                self.embedding_ids = meta.get("embedding_ids", [])
                
                # Backwards compatibility for existing metadata
                if len(self.embedding_ids) != len(self.person_ids):
                    self.embedding_ids = [f"legacy_{i}" for i in range(len(self.person_ids))]
                    
                self.person_names = meta.get("person_names", {})
                print(f"[FAISSManager] Loaded index: {self.index.ntotal} vectors, "
                      f"{len(set(self.person_ids))} persons")
                return True
            else:
                print("[FAISSManager] No saved index found, starting fresh")
                self.index = faiss.IndexFlatIP(self.dim)
                return False
        except Exception as e:
            print(f"[FAISSManager] Load error: {e}")
            self.index = faiss.IndexFlatIP(self.dim)
            return False

    # ── Properties ─────────────────────────────────────────────

    @property
    def total(self):
        return self.index.ntotal if self.index else 0

    @property
    def total_persons(self):
        return len(set(self.person_ids))

