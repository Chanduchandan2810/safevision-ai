"""
identity_engine.py — Singleton. Fusion + voting + re-entry buffer.
Votes and confirmations now store person_id (UUID) instead of names.
"""
import time
import threading
import numpy as np
from collections import defaultdict
from config import (
    FACE_THRESHOLD, BODY_THRESHOLD,
    FACE_WEIGHT, BODY_WEIGHT,
    VOTE_WINDOW, MAX_ATTEMPTS,
    BUFFER_MAX_SIZE, BUFFER_TTL_SEC,
    buffer_lock
)


class IdentityEngine:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        self.confirmed = {}
        self.votes = defaultdict(list)
        self.attempts = defaultdict(int)
        self.buffer = {}        
        self._lock = threading.Lock()
        self.last_seen_gid = {}

        t = threading.Thread(target=self._cleanup_loop, daemon=True)
        t.start()

        print("Identity engine ready!")

    def clear(self):
        """Clear all recognition cache and memory states."""
        with self._lock:
            self.confirmed.clear()
            self.votes.clear()
            self.attempts.clear()
            self.last_seen_gid.clear()
        with buffer_lock:
            self.buffer.clear()
        print("[IdentityEngine] Completely cleared recognition cache.")

    def _update_gid_time(self, gid):
        with self._lock:
            self.last_seen_gid[gid] = time.time()

    def is_confirmed(self, gid):
        self._update_gid_time(gid)
        with self._lock:
            return gid in self.confirmed

    def get_confirmed(self, gid):
        self._update_gid_time(gid)
        with self._lock:
            return self.confirmed.get(gid)

    def confirm(self, gid, person_id, face_emb, body_emb, cam_id):
        self._update_gid_time(gid)
        """Confirm a global_id as a specific person_id (UUID string)."""
        with self._lock:
            self.confirmed[gid] = person_id
        self._update_buffer(person_id, face_emb, body_emb, cam_id)

    def increment_attempt(self, gid):
        self._update_gid_time(gid)
        with self._lock:
            self.attempts[gid] += 1
            return self.attempts[gid]

    def fuse(self, face_conf, body_conf, face_avail):
        if face_avail and face_conf:
            return face_conf * FACE_WEIGHT + (body_conf or 0.0) * BODY_WEIGHT
        return body_conf or 0.0

    def add_vote(self, gid, person_id):
        self._update_gid_time(gid)
        """Add a vote for person_id (UUID string) for this global_id."""
        with self._lock:
            self.votes[gid].append(person_id)
            if len(self.votes[gid]) > VOTE_WINDOW:
                self.votes[gid].pop(0)

    def get_majority(self, gid):
        self._update_gid_time(gid)
        with self._lock:
            votes = list(self.votes.get(gid, []))

        if not votes:
            return None

        counts = defaultdict(int)
        for v in votes:
            counts[v] += 1

        best = max(counts, key=counts.get)
        return best if counts[best] > len(votes) // 2 else None

    def check_reentry(self, face_emb, body_emb):
        best_score = 0.0
        best_name = None

        with buffer_lock:
            buf = dict(self.buffer)

        for name, data in buf.items():
            score = 0.0

            if face_emb is not None and data.get("face_emb") is not None:
                fs = float(np.dot(face_emb, data["face_emb"]))
                if fs > FACE_THRESHOLD:
                    score = fs

            elif body_emb is not None and data.get("body_emb") is not None:
                bs = float(np.dot(body_emb, data["body_emb"]))
                if bs > BODY_THRESHOLD:
                    score = bs

            if score > best_score:
                best_score = score
                best_name = name

        if best_name and best_score >= BODY_THRESHOLD:
            return best_name, best_score

        return None, 0.0

    def _update_buffer(self, name, face_emb, body_emb, cam_id):
        now = time.time()

        with buffer_lock:
            if len(self.buffer) >= BUFFER_MAX_SIZE and name not in self.buffer:
                oldest = min(
                    self.buffer,
                    key=lambda k: self.buffer[k].get("last_seen", 0)
                )
                del self.buffer[oldest]

            existing = self.buffer.get(name, {})
            log = existing.get("movement_log", [])

            if not log or (now - log[-1]["time"]) > 60:
                log.append({"cam_id": cam_id, "time": now})
                log = log[-5:]

            self.buffer[name] = {
                "face_emb": face_emb if face_emb is not None else existing.get("face_emb"),
                "body_emb": body_emb if body_emb is not None else existing.get("body_emb"),
                "last_seen": now,
                "movement_log": log
            }

    def _cleanup_loop(self):
        while True:
            time.sleep(60)
            now = time.time()

            # Buffer cleanup
            with buffer_lock:
                stale = [
                    k for k, v in self.buffer.items()
                    if now - v.get("last_seen", 0) > BUFFER_TTL_SEC
                ]

                for k in stale:
                    del self.buffer[k]
                    
            # Track ID cleanup (prevent memory leak from monotonic BoT-SORT IDs)
            with self._lock:
                stale_gids = [
                    g for g, last_seen in self.last_seen_gid.items()
                    if now - last_seen > 120  # Expire tracks not seen in 2 mins
                ]
                for g in stale_gids:
                    self.confirmed.pop(g, None)
                    self.votes.pop(g, None)
                    self.attempts.pop(g, None)
                    self.last_seen_gid.pop(g, None)

    def reset_for_retry(self, gid):
        """Call when person gets closer — fresh start for recognition"""
        with self._lock:
            if gid in self.confirmed:
                confirmed_name = self.confirmed[gid]

                # Only reset if was Unknown or low confidence
                # Don't reset already confirmed missing persons
                if confirmed_name and "Unknown" not in confirmed_name:
                    return

                del self.confirmed[gid]

            self.attempts[gid] = 0
            self.votes[gid] = []