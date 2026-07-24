from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from supabase_client import supabase
import datetime

router = APIRouter(prefix="/api/v1/timeline", tags=["Timeline"])

@router.get("/{person_id}")
async def get_timeline(person_id: str):
    try:
        events = []
        
        # 1. Person Last Seen (we can get from missing_persons table)
        person_resp = supabase.table("missing_persons").select("*").eq("id", person_id).maybe_single().execute()
        if person_resp.data:
            person = person_resp.data
            events.append({
                "id": f"ls_{person['id']}",
                "type": "last_seen",
                "timestamp": person.get("last_seen_date"),
                "location": person.get("last_seen_location"),
                "title": "Last Seen Location",
                "description": person.get("description"),
                "latitude": person.get("last_seen_lat"),
                "longitude": person.get("last_seen_lng"),
                "image_url": person.get("images")[0] if person.get("images") else None
            })

        # 2. Public Sighting Reports
        # For reports, we need to check both public_reports and review_needed_reports
        reports_resp = supabase.table("public_reports").select("*").eq("detected_person_id", person_id).execute()
        for r in (reports_resp.data or []):
            if r.get("status") in ["reviewed", "matched"]:
                events.append({
                    "id": r["id"],
                    "type": "report",
                    "timestamp": r.get("report_time"),
                    "location": r.get("report_location"),
                    "title": "Confirmed Public Sighting",
                    "description": r.get("notes") or "Verified reported sighting.",
                    "latitude": r.get("gps_lat"),
                    "longitude": r.get("gps_lng"),
                    "confidence": r.get("ai_confidence"),
                    "image_url": r.get("uploaded_images")[0] if r.get("uploaded_images") else None,
                    "metadata": {
                        "reporter": r.get("reporter_name"),
                        "resolvedBy": r.get("resolved_by"),
                        "resolvedAt": r.get("resolved_at")
                    }
                })

        review_resp = supabase.table("review_needed_reports").select("*").eq("target_person_id", person_id).execute()
        for r in (review_resp.data or []):
            if r.get("status") == "pending":
                events.append({
                    "id": r["id"],
                    "type": "review_needed",
                    "timestamp": r.get("created_at"),
                    "location": r.get("location"),
                    "title": "Needs Police Review",
                    "description": r.get("notes") or "Citizen submitted a low-confidence sighting.",
                    "latitude": r.get("latitude"),
                    "longitude": r.get("longitude"),
                    "confidence": r.get("ai_confidence"),
                    "image_url": r.get("image_url") or r.get("best_image_url"),
                    "metadata": {
                        "reporter": r.get("reporter_name"),
                        "isReviewNeeded": True
                    }
                })

        # 3. Alerts
        alerts_resp = supabase.table("alerts").select("*").eq("person_id", person_id).execute()
        for a in (alerts_resp.data or []):
            events.append({
                "id": a["id"],
                "type": "alert",
                "timestamp": a.get("created_at"),
                "location": a.get("location"),
                "title": f"Camera Detection: {a.get('camera_id')}",
                "description": f"Automated detection caught by camera network with {a.get('confidence')}% confidence.",
                "latitude": a.get("latitude"),
                "longitude": a.get("longitude"),
                "confidence": a.get("confidence"),
                "image_url": a.get("image_url"),
                "source_id": a.get("camera_id"),
                "metadata": {"status": a.get("status")}
            })

        # 4. Activity Logs
        logs_resp = supabase.table("activity_logs").select("*").eq("target_id", person_id).eq("target_type", "missing_person").execute()
        for log in (logs_resp.data or []):
            events.append({
                "id": log["id"],
                "type": "note",
                "timestamp": log.get("created_at"),
                "location": "Station Updates",
                "title": log.get("action"),
                "description": log.get("details")
            })

        # Sort newest to oldest
        events.sort(key=lambda x: x["timestamp"] or "", reverse=True)

        return {"data": events}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
