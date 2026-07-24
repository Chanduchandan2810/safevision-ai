"""
faiss_search.py — UUID-based FAISS search. Singleton.
Delegates all index operations to FAISSManager.
"""

from config import FACE_THRESHOLD
from faiss_manager import FAISSManager


class FaceSearchEngine:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        self._manager = FAISSManager.get_instance()
        # Attempt to load persisted index from disk
        self._manager.load()

    def search(self, embedding):
        """
        Search FAISS for the nearest match.
        Returns: {"match": bool, "person_id": str|None, "conf": float}
        """
        return self._manager.search(embedding, threshold=FACE_THRESHOLD)

    def get_person_name(self, person_id):
        """Resolve person_id to a human-readable name (for Telegram alerts)."""
        return self._manager.get_person_name(person_id)

    @property
    def total(self):
        return self._manager.total

    @property
    def total_persons(self):
        return self._manager.total_persons

    @property
    def manager(self):
        """Direct access to FAISSManager for add/remove operations."""
        return self._manager