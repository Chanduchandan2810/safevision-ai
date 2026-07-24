from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from realtime_manager import realtime_db_manager
from logger import backend_logger

router = APIRouter(tags=["Realtime"])

@router.websocket("/api/v1/realtime")
async def realtime_endpoint(websocket: WebSocket):
    connection = await realtime_db_manager.connect(websocket)
    if not connection:
        return
        
    try:
        while True:
            # Keep connection alive, listen for any client messages if needed
            data = await websocket.receive_text()
            backend_logger.debug(f"Realtime WS received message: {data}")
    except WebSocketDisconnect:
        realtime_db_manager.disconnect(connection)
    except Exception as e:
        backend_logger.error(f"Realtime WS error: {e}")
        realtime_db_manager.disconnect(connection)
