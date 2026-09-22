from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Dict, Any

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

@router.get("/{hostname}/profile")
def get_endpoint_profile(hostname: str, db: Session = Depends(get_db)):
    endpoint_events = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.hostname == hostname).order_by(events.NormalizedEvent.timestamp.desc()).limit(50).all()
    endpoint_alerts = db.query(cases.Alert).filter(cases.Alert.hostname == hostname).all()
    return {
        "hostname": hostname,
        "recent_events": endpoint_events,
        "alerts": endpoint_alerts
    }
