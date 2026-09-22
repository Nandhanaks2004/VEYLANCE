from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from backend.core.database import engine, Base
from backend.core.config import settings

# Import routers
from backend.api import events, alerts, cases, iocs, users, endpoints, health, monitor, scenarios, osint
from backend.realtime.websocket import manager

# Create tables (For dev/SQLite. Use Alembic for production)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.PROJECT_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Websocket
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Include Routers
app.include_router(events.router, prefix="/api/events", tags=["events"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"])
app.include_router(cases.router, prefix="/api/cases", tags=["cases"])
app.include_router(monitor.router, prefix="/api/monitor", tags=["monitor"])
app.include_router(scenarios.router, prefix="/api/scenarios", tags=["scenarios"])
app.include_router(iocs.router, prefix="/api/iocs", tags=["iocs"])
app.include_router(osint.router, prefix="/api/osint", tags=["osint"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(endpoints.router, prefix="/api/endpoints", tags=["endpoints"])
app.include_router(health.router, prefix="/api/health", tags=["system"])

@app.get("/")
def read_root():
    return {"status": "SOC Platform API is running"}

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
