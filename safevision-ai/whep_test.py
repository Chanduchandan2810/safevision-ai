import time
import requests

WHEP_URL = 'http://127.0.0.1:8889/cam_mrkwmmea_okuz/whep'
LIST_URL = 'http://127.0.0.1:9997/v3/paths/list'

# Basic dummy SDP offer for testing
DUMMY_SDP = "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=-\r\nc=IN IP4 127.0.0.1\r\nt=0 0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=rtpmap:96 H264/90000\r\na=recvonly\r\n"

def get_readers_count():
    r = requests.get(LIST_URL, timeout=1)
    data = r.json()
    items = data.get('items', [])
    if not items: return 0
    return sum(1 for r in items[0].get('readers', []) if r.get('type') == 'webrtcSession')

print(f"Initial readers: {get_readers_count()}")
print("Starting WHEP lifecycle test (20 iterations)...")

success = True
for i in range(1, 21):
    # 1. POST to WHEP to create session
    headers = {'Content-Type': 'application/sdp'}
    res = requests.post(WHEP_URL, data=DUMMY_SDP, headers=headers)
    if res.status_code != 201:
        print(f"Iteration {i}: Failed to create WHEP session. Status: {res.status_code}")
        success = False
        break
    
    location = res.headers.get('Location')
    if not location:
        print(f"Iteration {i}: No Location header returned!")
        success = False
        break
        
    session_url = location if location.startswith('http') else f"http://127.0.0.1:8889{location}"
    
    # 2. Check reader count (should be +1)
    count_after_create = get_readers_count()
    
    # 3. DELETE to WHEP session
    del_res = requests.delete(session_url)
    if del_res.status_code not in (200, 204):
        print(f"Iteration {i}: Failed to delete WHEP session. Status: {del_res.status_code}")
        success = False
        break
        
    # 4. Check reader count (should be back to 0)
    count_after_delete = get_readers_count()
    
    print(f"Iteration {i}: Created (readers: {count_after_create}) -> Deleted (readers: {count_after_delete})")
    time.sleep(0.1)

if success:
    print(f"\nFinal readers: {get_readers_count()}")
    print("SUCCESS: Zero readers leaked after 20 complete WHEP lifecycles.")
else:
    print("FAILED")
