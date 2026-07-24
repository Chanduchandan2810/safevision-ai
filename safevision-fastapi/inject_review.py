import datetime

def inject_review_endpoints():
    with open("main.py", "r", encoding="utf-8") as f:
        content = f.read()

    new_endpoints = """
# ---------------------------------------------------------------------------
# REVIEW NEEDED REPORTS ENDPOINTS (RECOVERED)
# ---------------------------------------------------------------------------
from pydantic import BaseModel
class ReviewActionPayload(BaseModel):
    action: str  # 'confirm', 'reject', 'restore'

@app.post("/api/v1/review-needed-reports/{report_id}/confirm")
async def confirm_review_report(report_id: str):
    import datetime
    import asyncio
    try:
        # Fetch the review report
        rev_resp = supabase.table("review_needed_reports").select("*").eq("id", report_id).maybe_single().execute()
        if not rev_resp.data:
            raise HTTPException(status_code=404, detail="Report not found")
        
        rev_data = rev_resp.data
        
        if rev_data.get("status") == "confirmed":
            return {"status": "success", "message": "Already confirmed"}

        person_id = rev_data.get("target_person_id")
        owner_station = rev_data.get("station_id")

        person_name = "Unknown"
        if person_id:
            person_resp = supabase.table("missing_persons").select("full_name").eq("id", person_id).maybe_single().execute()
            if person_resp.data:
                person_name = person_resp.data["full_name"]

        # 1. Create permanent public report
        pub_data = {
            "reporter_name": rev_data.get("reporter_name"),
            "reporter_phone": rev_data.get("reporter_phone"),
            "report_location": rev_data.get("location"),
            "gps_lat": rev_data.get("latitude"),
            "gps_lng": rev_data.get("longitude"),
            "notes": rev_data.get("notes"),
            "uploaded_images": [rev_data.get("image_url")] if rev_data.get("image_url") else [],
            "best_image_url": rev_data.get("best_image_url") or rev_data.get("image_url"),
            "analysis_results": rev_data.get("analysis_results") or [],
            "match_status": "matched",
            "ai_confidence": rev_data.get("confidence"),
            "detected_person_id": person_id,
            "nearest_station_id": owner_station,
            "status": "matched",
            "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        pub_resp = supabase.table("public_reports").insert(pub_data).select().execute()
        new_pub_id = pub_resp.data[0]["id"] if pub_resp.data else None

        # 2. Create Alert
        alert_data = {
            "person_id": person_id,
            "person_name": person_name,
            "confidence": rev_data.get("confidence"),
            "station_id": owner_station,
            "location": rev_data.get("location"),
            "image_url": rev_data.get("best_image_url") or rev_data.get("image_url"),
            "status": "active",
            "latitude": rev_data.get("latitude"),
            "longitude": rev_data.get("longitude"),
        }
        alert_resp = supabase.table("alerts").insert(alert_data).select().execute()
        alert_id = alert_resp.data[0]["id"] if alert_resp.data else None
        
        if alert_resp.data:
            asyncio.create_task(realtime_db_manager.broadcast_event("alerts", "INSERT", alert_resp.data[0]))

        # 3. Activity Logs
        supabase.table("activity_logs").insert({
            "action": "SYSTEM_ALERT",
            "target_type": "alert",
            "target_id": str(alert_id),
            "details": f"Officer confirmed sighting for {person_name}",
        }).execute()

        # 4. Delete temporary review record
        supabase.table("review_needed_reports").delete().eq("id", report_id).execute()

        return {"status": "success", "message": "Report confirmed"}
    except Exception as e:
        print(f"Error confirming review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/review-needed-reports/{report_id}/reject")
async def reject_review_report(report_id: str):
    try:
        expires_at = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=7)).isoformat()
        supabase.table("review_needed_reports").update({
            "status": "rejected",
            "expires_at": expires_at
        }).eq("id", report_id).execute()
        
        # Log it
        supabase.table("activity_logs").insert({
            "action": "REVIEW_REPORT_REJECTED",
            "target_type": "review_needed",
            "target_id": report_id,
            "details": f"Officer rejected sighting report",
        }).execute()
        return {"status": "success", "message": "Report rejected"}
    except Exception as e:
        print(f"Error rejecting review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/review-needed-reports/{report_id}/restore")
async def restore_review_report(report_id: str):
    try:
        supabase.table("review_needed_reports").update({
            "status": "pending",
            "expires_at": None
        }).eq("id", report_id).execute()
        
        supabase.table("activity_logs").insert({
            "action": "REVIEW_REPORT_RESTORED",
            "target_type": "review_needed",
            "target_id": report_id,
            "details": f"Officer restored sighting report",
        }).execute()
        return {"status": "success", "message": "Report restored"}
    except Exception as e:
        print(f"Error restoring review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

"""
    if "def confirm_review_report" not in content:
        # Append before health endpoint
        health_idx = content.find("@app.get(\"/health\"")
        if health_idx != -1:
            new_content = content[:health_idx] + new_endpoints + content[health_idx:]
            with open("main.py", "w", encoding="utf-8") as f:
                f.write(new_content)
            print("Successfully injected review endpoints!")
        else:
            print("Could not find health endpoint.")
    else:
        print("Endpoints already exist.")

inject_review_endpoints()
