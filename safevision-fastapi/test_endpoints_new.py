import asyncio
from fastapi.testclient import TestClient
import sys
import os

# Add backend directory to path
sys.path.append(r"c:\missing person antigravity\safevision-fastapi")

from main import app

client = TestClient(app)

def run_tests():
    print("Testing Alerts...")
    try:
        resp = client.get("/api/v1/alerts")
        print(f"GET /api/v1/alerts -> {resp.status_code}")
    except Exception as e:
        print(f"Failed: {e}")

    print("\nTesting Notifications...")
    try:
        resp = client.get("/api/v1/notifications")
        print(f"GET /api/v1/notifications -> {resp.status_code}")
    except Exception as e:
        print(f"Failed: {e}")

    print("\nTesting Timeline...")
    try:
        resp = client.get("/api/v1/timeline/12345")
        print(f"GET /api/v1/timeline/12345 -> {resp.status_code}")
    except Exception as e:
        print(f"Failed: {e}")

    print("\nTesting WebSocket Registration...")
    try:
        # Just checking if the route exists in app.routes
        routes = [r.path for r in app.routes if hasattr(r, "path")]
        if "/api/v1/realtime" in routes:
            print("WS /api/v1/realtime is registered!")
        else:
            print("WS /api/v1/realtime is NOT registered.")
    except Exception as e:
        print(f"Failed: {e}")

if __name__ == "__main__":
    run_tests()
