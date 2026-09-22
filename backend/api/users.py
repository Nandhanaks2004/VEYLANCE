from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Dict, Any

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

@router.get("/{username}/profile")
def get_user_profile(username: str, db: Session = Depends(get_db)):
    user_events = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.username == username).order_by(events.NormalizedEvent.timestamp.desc()).limit(50).all()
    user_alerts = db.query(cases.Alert).filter(cases.Alert.username == username).all()
    return {
        "username": username,
        "recent_events": user_events,
        "alerts": user_alerts
    }
