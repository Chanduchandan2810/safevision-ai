from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from supabase_client import supabase
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/notifications", tags=["Notifications"])

class NotificationUpdate(BaseModel):
    is_read: Optional[bool] = None

@router.get("")
async def get_notifications(station_id: Optional[str] = None):
    try:
        query = supabase.table("notifications").select("*")
        if station_id:
            query = query.or_(f"station_id.eq.{station_id},station_id.is.null")
        resp = query.execute()
        return {"data": resp.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{notif_id}/read")
async def mark_read(notif_id: str):
    try:
        resp = supabase.table("notifications").update({"is_read": True}).eq("id", notif_id).select().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Notification not found")
        return {"data": resp.data[0]}
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{notif_id}")
async def update_notification(notif_id: str, payload: dict):
    try:
        resp = supabase.table("notifications").update(payload).eq("id", notif_id).select().execute()
        if not resp.data:
            raise HTTPException(status_code=404, detail="Notification not found")
        return {"data": resp.data[0]}
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{notif_id}")
async def delete_notification(notif_id: str):
    try:
        resp = supabase.table("notifications").delete().eq("id", notif_id).execute()
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
