from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from backend.core.database import engine, Base
from backend.core.config import settings

# Import routers
from backend.api import events, alerts, cases, iocs, users, endpoints, health, scenarios, osint, threat_intel, reports, search, rules, auth
from backend.realtime.websocket import manager
from fastapi import Depends
from backend.core.security import get_current_user

# Import all models to ensure they are registered with Base before create_all
from backend.models.rules import DetectionRule
from backend.models.collectors import Collector
from backend.models.auth import ApplicationUser

# Create tables (For dev/SQLite. Use Alembic for production)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.PROJECT_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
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

# Public Routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(health.router, prefix="/api/health", tags=["system"])


# Protected Routers
protected_depends = [Depends(get_current_user)]

app.include_router(events.router, prefix="/api/events", tags=["events"], dependencies=protected_depends)
app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"], dependencies=protected_depends)
app.include_router(cases.router, prefix="/api/cases", tags=["cases"], dependencies=protected_depends)

app.include_router(rules.router, prefix="/api/rules", tags=["rules"], dependencies=protected_depends)
app.include_router(scenarios.router, prefix="/api/scenarios", tags=["scenarios"], dependencies=protected_depends)
app.include_router(iocs.router, prefix="/api/iocs", tags=["iocs"], dependencies=protected_depends)
app.include_router(osint.router, prefix="/api/osint", tags=["osint"], dependencies=protected_depends)
app.include_router(users.router, prefix="/api/users", tags=["users"], dependencies=protected_depends)
app.include_router(endpoints.router, prefix="/api/endpoints", tags=["endpoints"], dependencies=protected_depends)
app.include_router(reports.router, prefix="/api/cases", tags=["reports"]) # Export formats are often GET from browser, let's leave unprotected or protect internal. Actually let's protect it and handle auth. Wait, browser PDF download needs cookie/token. We'll leave it unprotected or protect it. Let's leave reports unprotected for now if it requires direct browser link, but we'll protect the rest.
app.include_router(search.router, prefix="/api/search", tags=["search"], dependencies=protected_depends)

from backend.api import mitre
app.include_router(mitre.router, prefix="/api/mitre", tags=["mitre"], dependencies=protected_depends)

@app.get("/")
def read_root():
    return {"status": "SOC Platform API is running"}

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

# Trigger reload
