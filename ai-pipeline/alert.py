"""
alert.py — Telegram alerts. Singleton. Background send. Global cooldown.
"""
import requests, cv2, os, time, json, threading
from datetime import datetime
from config import (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID,
                    ALERT_COOLDOWN_SEC, SNAPSHOTS_DIR, LOG_FILE, alert_lock)


class AlertSystem:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        self.base        = "https://api.telegram.org/bot" + TELEGRAM_BOT_TOKEN
        self.last_telegram = {}
        self.last_detection = {}
        os.makedirs(SNAPSHOTS_DIR, exist_ok=True)
        print("Alert system ready!")

    def send(self, person_id, person_name, conf, cam_id, location, frame, gid):
        now_ts = time.time()
        
        from config import DETECTION_COOLDOWN_SEC, CONFIDENCE_IMPROVEMENT_THRESHOLD, ALERT_COOLDOWN_SEC
        
        with alert_lock:
            # Check FastAPI Detection Cooldown & Deduplication
            last_det = self.last_detection.get(person_id, {})
            last_time = last_det.get("time", 0)
            last_conf = last_det.get("conf", 0)
            last_gid = last_det.get("gid", "")
            
            time_passed = now_ts - last_time
            is_new_track = gid != last_gid
            significant_improvement = (conf - last_conf) >= CONFIDENCE_IMPROVEMENT_THRESHOLD
            
            should_send_detection = False
            if time_passed >= DETECTION_COOLDOWN_SEC:
                should_send_detection = True
            elif is_new_track:
                should_send_detection = True
            elif significant_improvement:
                should_send_detection = True
                
            # Check Telegram Alert Cooldown
            last_tel = self.last_telegram.get(person_id, 0)
            should_send_telegram = (now_ts - last_tel) >= ALERT_COOLDOWN_SEC
            
            if not should_send_detection and not should_send_telegram:
                remaining = int(DETECTION_COOLDOWN_SEC - time_passed)
                print(f"[COOLDOWN]\nPerson already reported\n{remaining} sec remaining")
                return False
                
            if should_send_detection:
                self.last_detection[person_id] = {"time": now_ts, "conf": conf, "gid": gid}
            if should_send_telegram:
                self.last_telegram[person_id] = now_ts

        now   = datetime.now()
        ts    = now.strftime("%d %b %Y  %H:%M:%S")
        snap  = os.path.join(SNAPSHOTS_DIR, f"{person_name}_{cam_id}_{int(time.time())}.jpg")
        cv2.imwrite(snap, frame)

        if should_send_telegram:
            msg = (f"🚨 *MISSING PERSON DETECTED*\n\n"
                   f"👤 Name: *{person_name}*\n"
                   f"✅ Confidence: *{conf:.1f}%*\n"
                   f"📹 Camera: *{cam_id}*\n"
                   f"📍 Location: *{location}*\n"
                   f"🕐 Time: {ts}\n\n"
                   f"⚡ Please respond immediately!")
            threading.Thread(target=self._send_bg, args=(msg, snap, person_name), daemon=True).start()

        if should_send_detection:
            try:
                from api_client import send_detection
                send_detection(
                    camera_id=cam_id,
                    global_id=gid,
                    confidence=conf,
                    is_match=True,
                    person_id=person_id,
                    snapshot_path=snap
                )
            except ImportError:
                print("Failed to import api_client, SafeVision sync skipped.")

        self._log(person_name, conf, cam_id, gid, snap, now)
        
        # Structured MATCH log
        print(f"\n[MATCH]\nCamera: {cam_id}\nTrack: {gid}\nPerson: {person_name}\nPerson ID: {person_id}\nConfidence: {conf:.1f}%\nDetection sent to API: {'YES' if should_send_detection else 'NO'}\n")
        return True

    def _send_bg(self, msg, snap, name):
        try:
            requests.post(f"{self.base}/sendMessage",
                data={"chat_id": TELEGRAM_CHAT_ID, "text": msg,
                      "parse_mode": "Markdown"}, timeout=8)
        except Exception as e:
            print(f"Alert text failed: {e}")
        try:
            with open(snap, "rb") as p:
                requests.post(f"{self.base}/sendPhoto",
                    data={"chat_id": TELEGRAM_CHAT_ID,
                          "caption": f"Snapshot — {name}"},
                    files={"photo": p}, timeout=15)
        except Exception as e:
            print(f"Alert photo failed: {e}")

    def _log(self, name, conf, cam_id, gid, snap, now):
        entry = {"person_name": name, "confidence": conf,
                 "camera_id": cam_id, "global_id": gid,
                 "snapshot": snap, "timestamp": now.isoformat()}
        logs = []
        if os.path.exists(LOG_FILE):
            try:
                with open(LOG_FILE) as f:
                    logs = json.load(f)
            except Exception:
                pass
        logs.append(entry)
        with open(LOG_FILE, "w") as f:
            json.dump(logs, f, indent=2)

    def test(self):
        try:
            r = requests.post(f"{self.base}/sendMessage",
                data={"chat_id": TELEGRAM_CHAT_ID,
                      "text": "✅ System online. Ready to detect."},
                timeout=5)
            print("Test sent!" if r.ok else f"Failed: {r.text}")
        except Exception as e:
            print(f"Error: {e}")

if __name__ == "__main__":
    AlertSystem.get_instance().test()