import asyncio
import sys
sys.path.append(r"c:\missing person antigravity\safevision-fastapi")
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_ws():
    try:
        with client.websocket_connect("/api/v1/realtime") as websocket:
            websocket.send_json({"type": "auth", "token": "test"})
            data = websocket.receive_json()
            print("Received:", data)
    except Exception as e:
        print("WebSocket Failed:", e)

if __name__ == "__main__":
    test_ws()
