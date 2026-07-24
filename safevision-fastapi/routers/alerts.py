from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from supabase_client import supabase
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/alerts", tags=["Alerts"])

class AlertUpdate(BaseModel):
    status: Optional[str] = None
    confidence: Optional[int] = None
    notes: Optional[str] = None

@router.get("")
async def get_alerts():
    try:
        resp = supabase.table("alerts").select("*").execute()
        return {"data": resp.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{alert_id}")
async def get_alert(alert_id: str):
    try:
        resp = supabase.table("alerts").select("*").eq("id", alert_id).maybe_single().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Alert not found")
        return {"data": resp.data}
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{alert_id}")
async def update_alert(alert_id: str, payload: AlertUpdate):
    try:
        update_data = {k: v for k, v in payload.model_dump().items() if v is not None}
        if not update_data:
            return {"data": None}
            
        resp = supabase.table("alerts").update(update_data).eq("id", alert_id).select().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Alert not found")
        return {"data": resp.data[0]}
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{alert_id}")
async def delete_alert(alert_id: str):
    try:
        resp = supabase.table("alerts").delete().eq("id", alert_id).execute()
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
