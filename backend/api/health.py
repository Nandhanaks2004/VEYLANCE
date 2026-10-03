from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from typing import Dict, Any

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

import time
import os
from backend.realtime.websocket import manager


@router.get("")
def get_health(db: Session = Depends(get_db)):
    start_time = time.time()
    
    # Check DB and get latency
    db_status = "operational"
    db_rows = 0
    recent_events = 0
    recent_alerts = 0
    db_size = 0
    try:
        from sqlalchemy import text
        db.execute(text("SELECT 1"))
        
        db_rows = db.query(events.NormalizedEvent).count()
        now = datetime.now(timezone.utc)
        five_mins_ago = now - timedelta(minutes=5)
        recent_events = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.timestamp >= five_mins_ago).count()
        recent_alerts = db.query(cases.Alert).filter(cases.Alert.timestamp >= five_mins_ago).count()
        
        if os.path.exists("backend/soc_platform.db"):
            db_size = os.path.getsize("backend/soc_platform.db")
    except Exception as e:
        print(f"DB error: {e}")
        db_status = "offline"
        
    latency_ms = int((time.time() - start_time) * 1000)
    
    return {
        "status": "operational" if db_status == "operational" else "degraded",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "metrics": {
            "apiLatency": latency_ms,
            "dbRows": db_rows,
            "recentEvents": recent_events,
            "recentAlerts": recent_alerts,
            "wsClients": len(manager.active_connections),
            "agentRunning": False,
            "dbSizeBytes": db_size
        },
        "components": {
            "api": {"status": "operational"},
            "database": {"status": db_status},
            "agent": {"status": "offline"},
            "websocket": {"status": "operational"}
        }
    }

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
