import os
import httpx
import time
from supabase import create_client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def test_add_person():
    print("=== TEST 1: Add Missing Person ===")
    
    # 1. Insert dummy person
    person_data = {
        "full_name": "Test Person",
        "images": ["https://github.com/torvalds.png"],
        "status": "missing",
        "police_station_id": None
    }
    resp = supabase.table("missing_persons").insert(person_data).select().execute()
    person_id = resp.data[0]["id"]
    print(f"Inserted person: {person_id}")
    
    # 2. Call /register-person
    r = httpx.post("http://127.0.0.1:8000/register-person", json={"person_id": person_id})
    print(f"/register-person response: {r.status_code} {r.text}")
    
    # 3. Wait a few seconds for background task to complete
    time.sleep(10)
    
    # 4. Check person_embeddings table
    emb_resp = supabase.table("person_embeddings").select("*").eq("person_id", person_id).execute()
    print(f"Embeddings found: {len(emb_resp.data)}")
    
    print("=== TEST 2: Add person then delete immediately ===")
    
    resp2 = supabase.table("missing_persons").insert(person_data).select().execute()
    person_id2 = resp2.data[0]["id"]
    print(f"Inserted person 2: {person_id2}")
    
    # Trigger register
    httpx.post("http://127.0.0.1:8000/register-person", json={"person_id": person_id2})
    print(f"Triggered /register-person for {person_id2}")
    
    # Delete immediately to trigger race condition in background task
    supabase.table("missing_persons").delete().eq("id", person_id2).execute()
    print(f"Deleted person {person_id2} immediately via supabase directly")
    
    # Wait for the background task to try to run
    time.sleep(5)
    
    # Check if we got an error by checking if embeddings were inserted
    emb_resp2 = supabase.table("person_embeddings").select("*").eq("person_id", person_id2).execute()
    print(f"Embeddings found for deleted person: {len(emb_resp2.data)}")
    
    print("Test complete.")

if __name__ == "__main__":
    test_add_person()
