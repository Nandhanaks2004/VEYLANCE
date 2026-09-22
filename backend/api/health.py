from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from typing import Dict, Any

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

@router.get("")
def get_health(db: Session = Depends(get_db)):
    health_status = {
        "status": "operational",
        "components": {
            "api": {"status": "operational"},
            "database": {"status": "operational"},
            "detection_engine": {"status": "operational"},
            "log_ingestion": {"status": "operational"},
            "websocket": {"status": "operational"}
        },
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    
    # Check DB
    try:
        from sqlalchemy import text
        db.execute(text("SELECT 1"))
    except Exception:
        health_status["components"]["database"]["status"] = "offline"
        health_status["status"] = "degraded"
        
    return health_status

@router.get("/metrics/security-health")
def get_security_health(range: str = "7D", db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    
    if range.upper() == "24H":
        start_time = now - timedelta(hours=24)
        bucket_size = timedelta(hours=1)
        num_buckets = 24
        format_str = "%H:00"
    elif range.upper() == "7D":
        start_time = now - timedelta(days=7)
        bucket_size = timedelta(days=1)
        num_buckets = 7
        format_str = "%b %d"
    else: # 30D
        start_time = now - timedelta(days=30)
        bucket_size = timedelta(days=1)
        num_buckets = 30
        format_str = "%b %d"
        
    # Get data
    events_data = db.query(events.NormalizedEvent.timestamp).filter(events.NormalizedEvent.timestamp >= start_time).all()
    alerts_data = db.query(cases.Alert.timestamp).filter(cases.Alert.timestamp >= start_time).all()
    
    if not events_data and not alerts_data:
        return []
        
    buckets = []
    current_time = start_time
    for _ in range(num_buckets):
        next_time = current_time + bucket_size
        buckets.append({
            "start": current_time,
            "end": next_time,
            "time": current_time.strftime(format_str),
            "event_count": 0,
            "alert_count": 0
        })
        current_time = next_time
        
    for ev in events_data:
        ev_ts = ev.timestamp
        # SQLite might sometimes return naive datetime even if timezone=True if it was stored improperly
        if ev_ts.tzinfo is None:
            ev_ts = ev_ts.replace(tzinfo=timezone.utc)
        for b in buckets:
            if b["start"] <= ev_ts < b["end"]:
                b["event_count"] += 1
                break
                
    for al in alerts_data:
        al_ts = al.timestamp
        if al_ts.tzinfo is None:
            al_ts = al_ts.replace(tzinfo=timezone.utc)
        for b in buckets:
            if b["start"] <= al_ts < b["end"]:
                b["alert_count"] += 1
                break
                
    result = []
    for b in buckets:
        result.append({
            "time": b["time"],
            "event_count": b["event_count"],
            "alert_count": b["alert_count"]
        })
        
    return result
