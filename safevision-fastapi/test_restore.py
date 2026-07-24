import asyncio
import uuid
import os
import datetime
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Import the endpoint from main.py
from main import restore_review_report, reject_review_report

class MockRequest:
    pass

async def run_tests():
    print("--- Starting Restore Verification ---")
    
    # 1. Create dummy data
    station_id = str(uuid.uuid4())
    person_id = str(uuid.uuid4())
    report_id = str(uuid.uuid4())
    
    supabase.table("police_stations").insert([
        {"id": station_id, "station_name": "Station", "officer_name": "Test1", "email": "s1@test.com", "phone": "111", "address": "Loc 1", "district": "Dist 1", "state": "State 1", "city": "City 1"}
    ]).execute()
    
    supabase.table("missing_persons").insert([
        {"id": person_id, "full_name": "Test Person", "police_station_id": station_id, "status": "missing"}
    ]).execute()
    
    supabase.table("review_needed_reports").insert([
        {
            "id": report_id, 
            "target_person_id": person_id, 
            "station_id": station_id, 
            "location": "Test Loc",
            "image_url": "http://test.com/img.jpg",
            "status": "pending"
        }
    ]).execute()
    
    user = {"role": "police", "station_id": station_id}
    req = MockRequest()

    try:
        # 2. Reject it
        print("Rejecting report...")
        await reject_review_report(report_id, request=req, user=user)
        
        # Verify it is rejected
        rejected = supabase.table("review_needed_reports").select("*").eq("id", report_id).execute()
        assert rejected.data[0]["status"] == "rejected"
        assert rejected.data[0]["expires_at"] is not None
        print("Report rejected successfully.")

        # 3. Restore it
        print("Restoring report...")
        res = await restore_review_report(report_id, request=req, user=user)
        print(res)

        # Verify it is pending
        restored = supabase.table("review_needed_reports").select("*").eq("id", report_id).execute()
        assert restored.data[0]["status"] == "pending"
        assert restored.data[0]["expires_at"] is not None # Should preserve the expires_at
        
        # Check no duplicates
        all_reports = supabase.table("review_needed_reports").select("id").eq("target_person_id", person_id).execute()
        assert len(all_reports.data) == 1
        
        print("Restore successful! No errors.")
        
    finally:
        # Cleanup
        supabase.table("review_needed_reports").delete().eq("id", report_id).execute()
        supabase.table("missing_persons").delete().eq("id", person_id).execute()
        supabase.table("police_stations").delete().eq("id", station_id).execute()
        print("Cleanup done.")

if __name__ == "__main__":
    asyncio.run(run_tests())
