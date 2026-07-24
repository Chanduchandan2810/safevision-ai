from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from supabase_client import supabase
from pydantic import BaseModel
from typing import List

router = APIRouter(prefix="/api/v1/reports", tags=["Reports"])

class AnalyticsSummary(BaseModel):
    totalDetections: int
    totalAlerts: int
    resolvedCases: int
    averageConfidence: float

class AnalyticsTimelineItem(BaseModel):
    date: str
    detections: int
    alerts: int
    resolved: int
    avgConfidence: float

class AnalyticsResponse(BaseModel):
    summary: AnalyticsSummary
    timeline: List[AnalyticsTimelineItem]

@router.get("/analytics", response_model=AnalyticsResponse)
async def get_reports_analytics(period: str = Query("daily", description="Grouping period: daily, weekly, or monthly")):
    """
    Fetch aggregated analytics for the Admin Reports dashboard.
    Performs grouping and counting at the database level using a PostgreSQL RPC.
    """
    if period not in ["daily", "weekly", "monthly"]:
        period = "daily"
        
    try:
        # Call the dedicated Postgres function to offload all grouping/aggregation to the database
        resp = supabase.rpc("get_admin_reports_analytics", {"p_period": period}).execute()
        
        if hasattr(resp, "error") and resp.error:
            raise HTTPException(status_code=500, detail=str(resp.error))
            
        data = resp.data
        if not data:
             # Fallback if no data is returned
             return {
                 "summary": {
                     "totalDetections": 0,
                     "totalAlerts": 0,
                     "resolvedCases": 0,
                     "averageConfidence": 0
                 },
                 "timeline": []
             }
             
        return data
        
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        raise HTTPException(status_code=500, detail=str(e))
