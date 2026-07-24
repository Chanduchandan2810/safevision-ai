import os

filepath = r"c:\missing person antigravity\safevision-fastapi\main.py"
with open(filepath, "r", encoding="utf-8") as f:
    content = f.read()

endpoints = """
# ---------------------------------------------------------------------------
# GET /api/v1/review-needed-reports
# ---------------------------------------------------------------------------
@app.get("/api/v1/review-needed-reports")
async def get_review_reports(user: dict = Depends(require_role("police"))):
    try:
        # Admin cannot access this anymore as per user request
        if user.get("role") != "police":
            raise HTTPException(status_code=403, detail="Forbidden: Only police can access reviews")
            
        station_id = user.get("station_id")
        if not station_id:
            raise HTTPException(status_code=403, detail="Forbidden: Station ID required")
            
        resp = supabase.table("review_needed_reports").select("*").eq("station_id", station_id).order("created_at", desc=True).execute()
        return {"data": resp.data}
    except Exception as e:
        backend_logger.error(f"Error fetching review reports: {e}")
        raise HTTPException(status_code=500, detail=str(e))

class ReviewActionRequest(BaseModel):
    review_notes: str = ""

# ---------------------------------------------------------------------------
# POST /api/v1/review-needed-reports/{report_id}/confirm
# ---------------------------------------------------------------------------
@app.post("/api/v1/review-needed-reports/{report_id}/confirm")
async def confirm_review_report(report_id: str, request: ReviewActionRequest, user: dict = Depends(require_role("police"))):
    try:
        station_id = user.get("station_id")
        if not station_id:
            raise HTTPException(status_code=403, detail="Forbidden")
            
        # Execute the RPC function to perform all steps transactionally
        rpc_resp = supabase.rpc("confirm_review_report", {
            "p_review_id": report_id,
            "p_review_notes": request.review_notes,
            "p_station_id": station_id
        }).execute()
        
        # Send notification (outside of transaction)
        try:
            # We don't have all details to send a very rich notification here, but we can send a simple one
            supabase.table("notifications").insert({
                "title": "🎯 Review Confirmed",
                "message": "A review-needed report has been confirmed and upgraded to an official alert.",
                "type": "alert",
                "target_role": "police",
                "station_id": station_id,
                "is_read": False,
            }).execute()
        except Exception as notif_e:
            backend_logger.error(f"Failed to send confirm notification: {notif_e}")
            
        return {"data": rpc_resp.data}
    except Exception as e:
        backend_logger.error(f"Error confirming review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------------------------
# POST /api/v1/review-needed-reports/{report_id}/reject
# ---------------------------------------------------------------------------
@app.post("/api/v1/review-needed-reports/{report_id}/reject")
async def reject_review_report(report_id: str, request: ReviewActionRequest, user: dict = Depends(require_role("police"))):
    import datetime
    try:
        station_id = user.get("station_id")
        if not station_id:
            raise HTTPException(status_code=403, detail="Forbidden")
            
        expires_at = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=5)).isoformat()
        
        resp = supabase.table("review_needed_reports").update({
            "status": "rejected",
            "notes": request.review_notes,
            "expires_at": expires_at
        }).eq("id", report_id).eq("station_id", station_id).select().execute()
        
        if not resp.data:
            raise HTTPException(status_code=404, detail="Review record not found or forbidden")
            
        return {"data": resp.data[0]}
    except Exception as e:
        backend_logger.error(f"Error rejecting review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------------------------
# POST /api/v1/review-needed-reports/{report_id}/restore
# ---------------------------------------------------------------------------
@app.post("/api/v1/review-needed-reports/{report_id}/restore")
async def restore_review_report(report_id: str, user: dict = Depends(require_role("police"))):
    try:
        station_id = user.get("station_id")
        if not station_id:
            raise HTTPException(status_code=403, detail="Forbidden")
            
        resp = supabase.table("review_needed_reports").update({
            "status": "pending",
            "expires_at": None
        }).eq("id", report_id).eq("station_id", station_id).select().execute()
        
        if not resp.data:
            raise HTTPException(status_code=404, detail="Review record not found or forbidden")
            
        return {"data": resp.data[0]}
    except Exception as e:
        backend_logger.error(f"Error restoring review report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

"""

if "def get_review_reports" not in content:
    content = content.replace("@app.get(\"/api/v1/alerts\")\nasync def get_alerts", endpoints + "\n@app.get(\"/api/v1/alerts\")\nasync def get_alerts")
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content)
    print("Injected review endpoints")
else:
    print("Already injected")
