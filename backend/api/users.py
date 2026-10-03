from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Dict, Any, List

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

@router.get("")
def get_all_users(db: Session = Depends(get_db)):
    """
    Returns a list of all distinct users with their event counts, alert counts, and last seen timestamp.
    """
    # Get distinct users from events
    users_stats = db.query(
        events.NormalizedEvent.username,
        func.count(events.NormalizedEvent.id).label('event_count'),
        func.max(events.NormalizedEvent.timestamp).label('last_seen')
    ).filter(events.NormalizedEvent.username != None).group_by(events.NormalizedEvent.username).all()
    
    # Get alert counts per user
    alert_counts = dict(db.query(
        cases.Alert.username,
        func.count(cases.Alert.id)
    ).filter(cases.Alert.username != None).group_by(cases.Alert.username).all())
    
    result = []
    for username, event_count, last_seen in users_stats:
        ac = alert_counts.get(username, 0)
        
        # Simple risk calculation
        risk_score = min(100, ac * 20 + event_count * 0.1)
        risk_level = "High" if risk_score >= 80 else ("Medium" if risk_score >= 40 else "Low")
        
        result.append({
            "username": username,
            "eventCount": event_count,
            "alertCount": ac,
            "lastSeen": last_seen.isoformat() if last_seen else None,
            "riskScore": round(risk_score),
            "riskLevel": risk_level
        })
        
    return sorted(result, key=lambda x: (x["lastSeen"] is None, x["lastSeen"]), reverse=True)


@router.get("/{username}/profile")
def get_user_profile(username: str, db: Session = Depends(get_db)):
    user_events = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.username == username).order_by(events.NormalizedEvent.timestamp.desc()).limit(100).all()
    user_alerts = db.query(cases.Alert).filter(cases.Alert.username == username).all()
    
    # Calculate associated hosts and IPs
    associated_hosts = set()
    associated_ips = set()
    
    for ev in user_events:
        if ev.hostname: associated_hosts.add(ev.hostname)
        if ev.source_ip: associated_ips.add(ev.source_ip)
        
    for alert in user_alerts:
        if alert.hostname: associated_hosts.add(alert.hostname)
        
    return {
        "username": username,
        "recent_events": user_events,
        "alerts": user_alerts,
        "associated_hosts": list(associated_hosts),
        "associated_ips": list(associated_ips)
    }
