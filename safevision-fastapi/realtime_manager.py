import asyncio
from fastapi import WebSocket, WebSocketDisconnect
from logger import backend_logger
from auth import verify_firebase_token

class RealtimeConnectionManager:
    def __init__(self):
        self.active_connections: list[dict] = []
        
    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        # Wait for authentication message
        try:
            auth_msg = await websocket.receive_json()
            if auth_msg.get("type") != "auth" or not auth_msg.get("token"):
                await websocket.close(code=1008, reason="Authentication required")
                return None
                
            user = verify_firebase_token(auth_msg["token"])
            
            try:
                from supabase_client import supabase
                user_resp = supabase.table("users").select("role, station_id").eq("firebase_uid", user.get("uid")).maybe_single().execute()
                db_user = getattr(user_resp, "data", None) if user_resp else None
                if db_user:
                    user["role"] = db_user.get("role")
                    user["station_id"] = db_user.get("station_id")
            except Exception as e:
                backend_logger.error(f"Failed to fetch user profile during WS auth: {e}")

            connection_info = {
                "websocket": websocket,
                "user": user
            }
            self.active_connections.append(connection_info)
            backend_logger.info(f"WebSocket authenticated for user: {user.get('email')}")
            await websocket.send_json({"type": "auth_success"})
            return connection_info
        except WebSocketDisconnect:
            return None
        except Exception as e:
            backend_logger.error(f"WebSocket auth failed: {e}")
            try:
                await websocket.close(code=1008, reason="Authentication failed")
            except Exception:
                pass
            return None

    def disconnect(self, connection_info: dict):
        if connection_info in self.active_connections:
            self.active_connections.remove(connection_info)

    async def broadcast_event(self, table: str, event_type: str, record: dict):
        """
        Broadcasts a database event to connected clients, respecting their roles.
        """
        message = {
            "type": "postgres_changes",
            "payload": {
                "table": table,
                "eventType": event_type,
                "new": record if event_type in ["INSERT", "UPDATE"] else None,
                "old": record if event_type == "DELETE" else None
            }
        }
        
        for conn in list(self.active_connections):
            user = conn["user"]
            ws = conn["websocket"]
            
            # Apply RLS logic in Python for WebSockets
            has_access = True
            
            if user.get("role") == "police":
                user_station = str(user.get("station_id"))
                if record and (record.get("_heartbeat") or record.get("_status_update")):
                    has_access = True
                elif table == "cameras":
                    # Let all stations receive camera updates (for "All" filter)
                    pass
                elif table == "camera_station_access":
                    # Let all stations receive access updates so they know if they were granted access
                    pass
                elif table == "alerts":
                    # Assuming alerts have a station_id or we filter by camera_id
                    if "station_id" in record and str(record.get("station_id")) != user_station:
                        has_access = False
                        
            if has_access:
                try:
                    await ws.send_json(message)
                except Exception:
                    self.disconnect(conn)

realtime_db_manager = RealtimeConnectionManager()
