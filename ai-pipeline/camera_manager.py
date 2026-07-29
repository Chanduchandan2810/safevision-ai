import threading
import time
import requests
from config import FASTAPI_URL, PIPELINE_API_KEY

def _auth_headers():
    return {"Authorization": f"Bearer {PIPELINE_API_KEY}"}

class CameraManager:
    _instance = None

    @classmethod
    def get_instance(cls, run_camera_fn=None):
        if cls._instance is None:
            if run_camera_fn is None:
                return None 
            cls._instance = cls(run_camera_fn)
        return cls._instance

    def __init__(self, run_camera_fn):
        self.active_cameras = {}
        self.run_camera_fn = run_camera_fn

    def reconcile_cameras(self, quiet=False):
        if not quiet:
            print(f"\n[CameraManager] Starting full reconciliation from Supabase...")
        try:
            # Fetch truth from Supabase (via FastAPI)
            if not quiet:
                print("[Sync Stage] Fetching Supabase Camera Record via FastAPI...")
            resp = requests.get(f"{FASTAPI_URL}/api/v1/cameras", headers=_auth_headers(), timeout=10)
            resp.raise_for_status()
            db_cameras_list = resp.json().get("data", [])
            db_cameras = {
                str(cam["id"]): {
                    "url": cam.get("stream_url"),
                    "location": cam.get("location"),
                    "station_id": cam.get("station_id"),
                    "camera_name": cam.get("camera_name")
                }
                for cam in db_cameras_list
            }
            if not quiet:
                print(f"[Sync Stage] [OK] Fetched {len(db_cameras)} cameras from Supabase.")
            
            # Sync AI Pipeline Threads
            for cam_id, cam_cfg in db_cameras.items():
                if cam_id not in self.active_cameras:
                    if not quiet: print(f"[CameraManager] Reconcile: Starting AI thread {cam_id}")
                    self.add_camera(cam_id, cam_cfg)
                elif self.active_cameras[cam_id]["config"]["url"] != cam_cfg["url"]:
                    if not quiet: print(f"[CameraManager] Reconcile: Updating AI thread {cam_id}")
                    self.remove_camera(cam_id)
                    time.sleep(1.0)
                    self.add_camera(cam_id, cam_cfg)

            for cam_id in list(self.active_cameras.keys()):
                if cam_id not in db_cameras:
                    if not quiet: print(f"[CameraManager] Reconcile: Stopping orphan AI thread {cam_id}")
                    self.remove_camera(cam_id)
                    
            if not quiet:
                print(f"[CameraManager] Reconciliation complete. Active cameras: {len(self.active_cameras)}")

        except Exception as e:
            print(f"[CameraManager] Failed to reconcile cameras: {e}")

    def load_startup_cameras(self):
        self.reconcile_cameras()

    def add_camera(self, camera_id, cam_cfg):
        print(f"Calling add_camera() for {camera_id}")
        if camera_id in self.active_cameras:
            print(f"Camera {camera_id} is already active.")
            return

        stop_event = threading.Event()
        t = threading.Thread(
            target=self._camera_wrapper,
            args=(camera_id, cam_cfg, stop_event),
            daemon=True
        )
        t.start()
        print(f"Thread created for {camera_id}")
        
        self.active_cameras[camera_id] = {
            "thread": t,
            "stop_event": stop_event,
            "config": cam_cfg
        }
        print(f"Active cameras: {list(self.active_cameras.keys())}")

    def _stop_thread(self, camera_id):
        if camera_id in self.active_cameras:
            self.active_cameras[camera_id]["stop_event"].set()
            del self.active_cameras[camera_id]

    def _camera_wrapper(self, camera_id, cam_cfg, stop_event):
        try:
            print(f"[CameraManager] [OK] AI Publisher Created for {camera_id}")
            self.run_camera_fn(camera_id, cam_cfg, stop_event)
        except Exception as e:
            print(f"[CameraManager] Camera {camera_id} crashed: {e}")
        finally:
            print(f"[CameraManager] Camera {camera_id} thread exited.")

    def remove_camera(self, camera_id):
        print(f"Calling remove_camera() for {camera_id}")
        if camera_id in self.active_cameras:
            thread = self.active_cameras[camera_id]["thread"]
            self.active_cameras[camera_id]["stop_event"].set()
            print("stop_event set")
            
            # Wait briefly for thread to terminate safely to prevent immediate race conditions
            thread.join(timeout=3.0)
            print("Thread joined")
            
            del self.active_cameras[camera_id]
            print(f"Active cameras: {list(self.active_cameras.keys())}")
            return True
        else:
            print(f"[CameraManager] Camera {camera_id} is already removed or does not exist.")
            return True

    def stop_all(self):
        for cam_id in list(self.active_cameras.keys()):
            self.remove_camera(cam_id)
