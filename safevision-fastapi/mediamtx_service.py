import httpx
import asyncio
from urllib.parse import quote
import re

import os

MEDIAMTX_API_URL = os.environ.get("MEDIAMTX_API_URL", "http://127.0.0.1:9997/v3")
MEDIAMTX_API_USER = os.environ.get("MEDIAMTX_API_USER", "")
MEDIAMTX_API_PASS = os.environ.get("MEDIAMTX_API_PASS", "")

if not MEDIAMTX_API_USER or not MEDIAMTX_API_PASS:
    print("STARTUP ERROR: MEDIAMTX_API_USER and MEDIAMTX_API_PASS environment variables are missing! MediaMTX API requests will fail.")

def _get_rtsp_url(stream_url: str) -> str:
    clean_url = stream_url.strip().rstrip("/")
    if clean_url.startswith("http://") and clean_url.endswith("/video"):
        base_url = clean_url.replace("http://", "rtsp://").replace("/video", "")
        http_base_url = clean_url.replace("/video", "")
        try:
            # We don't want to block the caller here for too long if it's sync, but this is used internally.
            # Best to ignore the httpx call here and just return the url format, 
            # as the actual verification is done in check_rtsp_url.
            pass
        except Exception:
            pass
        return f"{base_url}/h264_ulaw.sdp"
    return stream_url

async def check_rtsp_url(stream_url: str) -> bool:
    """
    Validates if the RTSP URL is reachable before registering.
    """
    if not stream_url:
        return False
        
    clean_url = stream_url.strip().rstrip("/")
    
    # Check IP Webcam app URL
    if clean_url.startswith("http://"):
        http_base_url = clean_url.replace("/video", "")
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(http_base_url)
                if resp.status_code < 500:
                    # Optimize clarity without overloading the phone's hardware encoder (prevents internal RTP sequence skips)
                    await client.get(f"{http_base_url}/settings/video_size?set=1280x720")
                    await client.get(f"{http_base_url}/settings/quality?set=50")
                    return True
                return False
        except Exception:
            return False
            
    # Check RTSP socket
    if clean_url.startswith("rtsp://"):
        try:
            host_port = clean_url.split("rtsp://")[1].split("/")[0]
            if "@" in host_port:
                host_port = host_port.split("@")[1]
            if ":" in host_port:
                host, port = host_port.split(":")
                port = int(port)
            else:
                host = host_port
                port = 554
            
            reader, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout=3.0)
            writer.close()
            await writer.wait_closed()
            return True
        except Exception:
            return False
            
    return True

async def register_path(camera_id: str, stream_url: str) -> bool:
    if not stream_url: return False
    rtsp_url = _get_rtsp_url(stream_url)
    path_name = quote(camera_id)
    url = f"{MEDIAMTX_API_URL}/config/paths/add/{path_name}"
    payload = {
        "source": rtsp_url,
        "sourceOnDemand": False,
        "sourceProtocol": "tcp"
    }
    try:
        async with httpx.AsyncClient(timeout=5.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            res = await client.post(url, json=payload)
            if res.status_code == 200:
                print(f"Registered MediaMTX path:\n{camera_id}")
                return True
            print(f"MediaMTX register failed\nStatus: {res.status_code}\nResponse: {res.text}\nCamera: {camera_id}")
            return False
    except Exception as e:
        print(f"MediaMTX register failed\nStatus: Exception\nResponse: {e}\nCamera: {camera_id}")
        return False

async def update_path(camera_id: str, stream_url: str) -> bool:
    if not stream_url: return False
    rtsp_url = _get_rtsp_url(stream_url)
    path_name = quote(camera_id)
    url = f"{MEDIAMTX_API_URL}/config/paths/edit/{path_name}"
    payload = {
        "source": rtsp_url,
        "sourceOnDemand": False,
        "sourceProtocol": "tcp"
    }
    try:
        async with httpx.AsyncClient(timeout=5.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            res = await client.post(url, json=payload)
            if res.status_code == 200:
                return True
            print(f"MediaMTX update_path failed for {camera_id}: [{res.status_code}] {res.text}")
            return False
    except Exception as e:
        print(f"MediaMTX update_path exception for {camera_id}: {e}")
        return False

async def remove_path(camera_id: str):
    path_name = quote(camera_id)
    url = f"{MEDIAMTX_API_URL}/config/paths/{path_name}"
    try:
        async with httpx.AsyncClient(timeout=5.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            res = await client.delete(url)
            if res.status_code != 200:
                print(f"MediaMTX remove_path failed for {camera_id}: [{res.status_code}] {res.text}")
    except Exception as e:
        print(f"MediaMTX remove_path exception for {camera_id}: {e}")

async def get_mediamtx_statuses() -> dict | None:
    statuses = {}
    try:
        async with httpx.AsyncClient(timeout=2.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            resp = await client.get(f"{MEDIAMTX_API_URL}/paths/list")
            if resp.status_code == 200:
                items = resp.json().get("items", [])
                for item in items:
                    name = item.get("name")
                    if name == "all_others":
                        continue
                    is_ready = item.get("ready", False)
                    statuses[name] = 'LIVE' if is_ready else 'CONNECTING'
                return statuses
            return None
    except Exception:
        return None

def determine_camera_status(camera_id: str, mtx_statuses: dict) -> str:
    return mtx_statuses.get(camera_id, 'OFFLINE')

async def is_mediamtx_alive() -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            resp = await client.get(f"{MEDIAMTX_API_URL}/paths/list")
            return resp.status_code == 200
    except Exception:
        return False

async def verify_path_exists(camera_id: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            resp = await client.get(f"{MEDIAMTX_API_URL}/paths/list")
            if resp.status_code == 200:
                items = resp.json().get("items", [])
                for item in items:
                    if item.get("name") == camera_id:
                        return True
            return False
    except Exception:
        return False

async def sync_all_cameras(db_cameras: list):
    """
    Reconciles all database cameras with MediaMTX paths.
    Creates missing, updates changed, deletes orphans.
    """
    try:
        async with httpx.AsyncClient(timeout=5.0, auth=(MEDIAMTX_API_USER, MEDIAMTX_API_PASS)) as client:
            resp = await client.get(f"{MEDIAMTX_API_URL}/config/paths/list")
            mtx_paths = {}
            if resp.status_code == 200:
                items = resp.json().get("items", [])
                for item in items:
                    name = item.get("name")
                    if name != "all_others":
                        mtx_paths[name] = item

            db_map = {str(c["id"]): c for c in db_cameras}

            changed = False
            for cam_id, cam in db_map.items():
                target_url = _get_rtsp_url(cam.get("stream_url", ""))
                if cam_id not in mtx_paths:
                    if target_url:
                        await register_path(cam_id, cam.get("stream_url", ""))
                        changed = True
                else:
                    current_url = mtx_paths[cam_id].get("source", "")
                    if current_url != target_url and target_url:
                        await update_path(cam_id, cam.get("stream_url", ""))
                        changed = True

            for path_name in list(mtx_paths.keys()):
                if path_name not in db_map:
                    await remove_path(path_name)
                    changed = True

            return changed
    except Exception as e:
        print(f"Error syncing MediaMTX: {e}")
        return False
