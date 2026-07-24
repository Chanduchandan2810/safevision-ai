import asyncio
import datetime
from supabase_client import supabase

async def test_insert():
    try:
        review_data = {
            "reporter_name": "Test Citizen",
            "reporter_phone": "1234567890",
            "location": "Test Location",
            "latitude": 12.34,
            "longitude": 56.78,
            "notes": "Testing",
            "image_url": "https://example.com/image.jpg",
            "best_image_url": "https://example.com/image.jpg",
            "analysis_results": [],
            "confidence": 50,
            "target_person_id": None,
            "station_id": None,
            "status": "pending"
        }
        print("Inserting into review_needed_reports...")
        review_resp = supabase.table("review_needed_reports").insert(review_data).select().execute()
        print("Success:", review_resp.data)
    except Exception as e:
        print("review_needed_reports insert failed:", e)

    try:
        report_data = {
            "reporter_name": "Test Citizen",
            "reporter_phone": "1234567890",
            "report_location": "Test Location",
            "gps_lat": 12.34,
            "gps_lng": 56.78,
            "notes": "Testing",
            "uploaded_images": ["https://example.com/image.jpg"],
            "best_image_url": "https://example.com/image.jpg",
            "analysis_results": [],
            "match_status": "matched",
            "ai_confidence": 80,
            "detected_person_id": None,
            "nearest_station_id": None,
            "status": "matched",
            "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        print("Inserting into public_reports...")
        report_resp = supabase.table("public_reports").insert(report_data).select().execute()
        print("Success:", report_resp.data)
    except Exception as e:
        print("public_reports insert failed:", e)

if __name__ == "__main__":
    asyncio.run(test_insert())
