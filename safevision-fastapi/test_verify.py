import asyncio
import json
import uuid
import datetime
import os
from supabase import create_client, Client
from dotenv import load_dotenv

# Set up supabase client
load_dotenv()
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Import the endpoints from FastAPI app
from main import (
    get_public_reports, get_public_report, 
    get_review_needed_reports, get_review_needed_report_by_id
)
from services.missing_persons_service import svc_delete_missing_person

class MockRequest:
    pass

async def run_tests():
    print("--- Starting End-to-End Verification ---")
    
    # 1. Create two test police stations
    station_1_id = str(uuid.uuid4())
    station_2_id = str(uuid.uuid4())
    supabase.table("police_stations").insert([
        {"id": station_1_id, "station_name": "Station 1", "officer_name": "Test1", "email": "s1@test.com", "phone": "111", "address": "Loc 1", "district": "Dist 1", "state": "State 1", "city": "City 1"},
        {"id": station_2_id, "station_name": "Station 2", "officer_name": "Test2", "email": "s2@test.com", "phone": "222", "address": "Loc 2", "district": "Dist 2", "state": "State 2", "city": "City 2"}
    ]).execute()
    print(f"Created stations: {station_1_id}, {station_2_id}")

    # 2. Create Person A (Station 1) and Person B (Station 2)
    person_a_id = str(uuid.uuid4())
    person_b_id = str(uuid.uuid4())
    
    supabase.table("missing_persons").insert([
        {"id": person_a_id, "full_name": "Person A", "police_station_id": station_1_id, "status": "missing"},
        {"id": person_b_id, "full_name": "Person B", "police_station_id": station_2_id, "status": "missing"}
    ]).execute()
    print(f"Created Person A ({person_a_id}) and Person B ({person_b_id})")

    # 3. Create a public report for Person A and a review report for Person B
    pub_a_id = str(uuid.uuid4())
    rev_b_id = str(uuid.uuid4())
    
    supabase.table("public_reports").insert([
        {
            "id": pub_a_id, 
            "detected_person_id": person_a_id, 
            "nearest_station_id": station_1_id, 
            "match_status": "matched", 
            "status": "matched", 
            "report_location": "Test Loc A",
            "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
    ]).execute()
    
    supabase.table("review_needed_reports").insert([
        {
            "id": rev_b_id, 
            "target_person_id": person_b_id, 
            "station_id": station_2_id, 
            "location": "Test Loc B",
            "image_url": "http://test.com/b.jpg",
            "status": "pending"
        }
    ]).execute()
    print(f"Created Public Report for A ({pub_a_id}) and Review Report for B ({rev_b_id})")

    # 4. Mock Users
    user_s1 = {"role": "police", "station_id": station_1_id}
    user_s2 = {"role": "police", "station_id": station_2_id}
    user_admin = {"role": "admin"}
    req = MockRequest()

    print("\n--- Verifying Station Isolation ---")
    
    # Station 1
    res1_pub = await get_public_reports(request=req, user=user_s1)
    res1_rev = await get_review_needed_reports(request=req, user=user_s1)
    print(f"Station 1 public reports count: {len(res1_pub['data'])}")
    print(f"Station 1 review reports count: {len(res1_rev['data'])}")
    assert any(r['id'] == pub_a_id for r in res1_pub['data']), "Station 1 should see pub A"
    assert not any(r['id'] == rev_b_id for r in res1_rev['data']), "Station 1 should NOT see rev B"
    
    # Station 2
    res2_pub = await get_public_reports(request=req, user=user_s2)
    res2_rev = await get_review_needed_reports(request=req, user=user_s2)
    print(f"Station 2 public reports count: {len(res2_pub['data'])}")
    print(f"Station 2 review reports count: {len(res2_rev['data'])}")
    assert not any(r['id'] == pub_a_id for r in res2_pub['data']), "Station 2 should NOT see pub A"
    assert any(r['id'] == rev_b_id for r in res2_rev['data']), "Station 2 should see rev B"

    # Admin
    resa_pub = await get_public_reports(request=req, user=user_admin)
    resa_rev = await get_review_needed_reports(request=req, user=user_admin)
    print(f"Admin public reports count: {len(resa_pub['data'])}")
    print(f"Admin review reports count: {len(resa_rev['data'])}")
    assert any(r['id'] == pub_a_id for r in resa_pub['data']), "Admin should see pub A"
    assert any(r['id'] == rev_b_id for r in resa_rev['data']), "Admin should see rev B"
    print("Isolation checks passed!")

    print("\n--- Verifying Cascade Delete ---")
    
    # Delete Person A
    class MockFaissManager:
        def remove_person(self, person_id, save_to_disk):
            print(f"Mock FAISS deleted {person_id}")

    try:
        await svc_delete_missing_person(
            person_a_id, 
            user_s1["role"], 
            user_s1["station_id"], 
            supabase, 
            MockFaissManager(), 
            "http://sync"
        )
        print("Person A deleted successfully.")
    except Exception as e:
        print(f"Delete failed: {e}")
        
    # Verify Person A's public report is gone
    check_pub = supabase.table("public_reports").select("*").eq("id", pub_a_id).execute()
    print(f"Public report A exists: {len(check_pub.data) > 0}")
    assert len(check_pub.data) == 0, "Public report A should be deleted"

    # Verify Person B is unaffected
    check_rev_b = supabase.table("review_needed_reports").select("*").eq("id", rev_b_id).execute()
    check_person_b = supabase.table("missing_persons").select("*").eq("id", person_b_id).execute()
    print(f"Review report B exists: {len(check_rev_b.data) > 0}")
    print(f"Person B exists: {len(check_person_b.data) > 0}")
    assert len(check_rev_b.data) == 1, "Review report B should remain"
    assert len(check_person_b.data) == 1, "Person B should remain"
    
    # Clean up test data
    supabase.table("missing_persons").delete().eq("id", person_b_id).execute()
    supabase.table("review_needed_reports").delete().eq("id", rev_b_id).execute()
    supabase.table("police_stations").delete().in_("id", [station_1_id, station_2_id]).execute()
    print("Cleanup complete. All End-to-End checks passed successfully!")

if __name__ == "__main__":
    asyncio.run(run_tests())
