import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from faiss_search import FaceSearchEngine


class SyncRequestHandler(BaseHTTPRequestHandler):
    def _send_response(self, status_code, message):
        self.send_response(status_code)
        self.send_header("Content-type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(message).encode("utf-8"))

    def do_GET(self):
        if self.path.startswith("/frame/"):
            try:
                camera_id = self.path.split("/")[-1]
                from camera_manager import CameraManager
                frame = CameraManager.get_instance().get_frame(camera_id)
                if frame:
                    self.send_response(200)
                    self.send_header("Content-type", "image/jpeg")
                    self.end_headers()
                    self.wfile.write(frame)
                else:
                    self._send_response(404, {"error": "Frame not available"})
            except Exception as e:
                print(f"[SYNC SERVER] Error serving frame: {e}")
                self._send_response(500, {"error": str(e)})
        else:
            self._send_response(404, {"error": "Not Found"})

    def do_POST(self):
        try:
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data)

            faiss_db = FaceSearchEngine.get_instance()
            
            if self.path == "/add_embedding":
                person_id = data.get("person_id")
                embedding_id = data.get("embedding_id")
                embedding = data.get("embedding")
                person_name = data.get("person_name")
                
                if not all([person_id, embedding_id, embedding]):
                    self._send_response(400, {"error": "Missing required fields"})
                    return
                    
                faiss_db.manager.add_embedding(person_id, embedding_id, embedding, person_name, save_to_disk=False)
                print(f"\n[SYNC]\nReceived embedding\nEmbedding ID:\n{embedding_id}\nPerson:\n{person_id}\nCurrent FAISS:\nPersons = {faiss_db.total_persons}\nVectors = {faiss_db.total}\n")
                self._send_response(200, {"status": "added", "embedding_id": embedding_id, "person_id": person_id})
                
            elif self.path == "/remove_embedding":
                embedding_id = data.get("embedding_id")
                if not embedding_id:
                    self._send_response(400, {"error": "Missing embedding_id"})
                    return
                    
                faiss_db.manager.remove_embedding(embedding_id, save_to_disk=False)
                print(f"[SYNC SERVER] Removed embedding {embedding_id}")
                self._send_response(200, {"status": "removed_embedding", "embedding_id": embedding_id})
                
            elif self.path == "/remove_person":
                person_id = data.get("person_id")
                if not person_id:
                    self._send_response(400, {"error": "Missing person_id"})
                    return
                    
                before_total = faiss_db.total
                faiss_db.manager.remove_person(person_id, save_to_disk=False)
                removed = before_total - faiss_db.total
                print(f"\n[SYNC]\nRemoved person\nRemoved vectors = {removed}\nRemaining vectors = {faiss_db.total}\n")
                self._send_response(200, {"status": "removed_person", "person_id": person_id})
                
            elif self.path == "/sync_camera_action":
                from camera_manager import CameraManager
                import requests
                from config import FASTAPI_URL, PIPELINE_API_KEY
                
                action = data.get("action")
                if not action:
                    self._send_response(400, {"error": "Missing action"})
                    return
                
                print(f"[Sync Stage] [SYNC] Pipeline received sync request: {action}")
                
                # We expect the payload for add/delete/update to have camera_id
                if action in ["add", "delete", "update"]:
                    camera_id = data.get("camera_id")
                    if camera_id:
                        print(f"Received {action.upper()}")
                        print(f"Camera ID: {camera_id}")
                
                cm = CameraManager.get_instance()
                
                if action in ["reconcile", "add", "delete", "update"]:
                    cm.reconcile_cameras(quiet=True)
                    self._send_response(200, {"status": "reconciled"})
                else:
                    self._send_response(400, {"error": "Unknown action"})
                
            else:
                self._send_response(404, {"error": "Not Found"})
                
        except Exception as e:
            print(f"[SYNC SERVER] Error: {e}")
            self._send_response(500, {"error": str(e)})

    def log_message(self, format, *args):
        # Suppress default HTTP logging to avoid spam
        pass

def start_sync_server(port=8001):
    def run_server():
        server = HTTPServer(('127.0.0.1', port), SyncRequestHandler)
        print(f"[SYNC SERVER] Listening on http://127.0.0.1:{port}")
        server.serve_forever()
        
    thread = threading.Thread(target=run_server, daemon=True)
    thread.start()
