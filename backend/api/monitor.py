from fastapi import APIRouter
from backend.collectors.windows_monitor import monitor_service

router = APIRouter()

@router.post("/start")
async def start_monitor():
    if not monitor_service.running:
        await monitor_service.start()
        return {"status": "started", "message": "Live Windows event monitoring started."}
    return {"status": "running", "message": "Monitor is already running."}

@router.post("/stop")
async def stop_monitor():
    if monitor_service.running:
        await monitor_service.stop()
        return {"status": "stopped", "message": "Live Windows event monitoring stopped."}
    return {"status": "stopped", "message": "Monitor is not running."}

@router.get("/status")
async def get_monitor_status():
    return {"running": monitor_service.running}
