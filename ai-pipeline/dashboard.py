"""
dashboard.py — Run: streamlit run dashboard.py
"""
import streamlit as st, json, os, time
from config import FACE_DB_PATH, LOG_FILE, SNAPSHOTS_DIR, CAMERAS

st.set_page_config(page_title="Missing Person Detection",
                   page_icon="🔍", layout="wide")
st.title("🔍 Missing Person Detection Dashboard")

def load_logs():
    if not os.path.exists(LOG_FILE):
        return []
    try:
        with open(LOG_FILE) as f:
            return json.load(f)
    except Exception:
        return []

logs = load_logs()

c1,c2,c3,c4 = st.columns(4)
c1.metric("Total Detections", len(logs))
c2.metric("Unique Persons",
    len(set(l["person_name"] for l in logs)) if logs else 0)
c3.metric("Active Cameras", len(CAMERAS))
c4.metric("Last Detection",
    logs[-1]["timestamp"][:16] if logs else "None")

st.divider()
st.subheader("Recent Detections")

if not logs:
    st.info("No detections yet. Start main.py.")
else:
    search   = st.text_input("Search by name", "")
    filtered = [l for l in reversed(logs)
                if search.lower() in l["person_name"].lower()
               ] if search else list(reversed(logs))
    for e in filtered[:25]:
        c1,c2,c3,c4 = st.columns([2,2,1,3])
        c1.write(f"**{e['person_name']}**")
        c2.write(f"📹 {e['camera_id']}")
        c3.write(f"✅ {e['confidence']:.1f}%")
        c4.write(str(e['timestamp'])[:16])
        snap = e.get("snapshot","")
        if snap and os.path.exists(snap):
            st.image(snap, width=150, caption=e["person_name"])

st.divider()
st.subheader("Movement Log")
if logs:
    persons = {}
    for l in logs:
        persons.setdefault(l["person_name"], []).append(l)
    for name, events in persons.items():
        with st.expander(f"👤 {name} — {len(events)} events"):
            for e in events:
                st.write(f"📹 {e['camera_id']}  |  "
                         f"✅ {e['confidence']:.1f}%  |  "
                         f"🕐 {str(e['timestamp'])[:16]}")

st.caption("Refreshes every 10 seconds")
time.sleep(10)
st.rerun()