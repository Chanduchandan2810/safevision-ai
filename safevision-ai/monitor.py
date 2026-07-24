import time
import requests

last_count = -1
start_time = time.time()

print("Monitoring MediaMTX WebRTC readers...")
while time.time() - start_time < 60:
    try:
        r = requests.get('http://127.0.0.1:9997/v3/paths/list', timeout=1)
        data = r.json()
        items = data.get('items', [])
        if not items:
            count = 0
        else:
            count = sum(1 for r in items[0].get('readers', []) if r.get('type') == 'webrtcSession')
            
        if count != last_count:
            print(f"[{time.strftime('%H:%M:%S')}] Active WebRTC Readers: {count}")
            last_count = count
    except Exception as e:
        pass
    time.sleep(0.1)

print("Monitoring finished.")
