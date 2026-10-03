from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Dict, Any, List

from backend.core.database import get_db
from backend.models import events, cases

router = APIRouter()

@router.get("")
def get_all_endpoints(db: Session = Depends(get_db)):
    """
    Returns a list of all distinct endpoints (hosts) with their event counts, alert counts, and last seen timestamp.
    """
    # Get distinct endpoints from events
    endpoint_stats = db.query(
        events.NormalizedEvent.hostname,
        func.count(events.NormalizedEvent.id).label('event_count'),
        func.max(events.NormalizedEvent.timestamp).label('last_seen')
    ).filter(events.NormalizedEvent.hostname != None).group_by(events.NormalizedEvent.hostname).all()
    
    # Get alert counts per endpoint
    alert_counts = dict(db.query(
        cases.Alert.hostname,
        func.count(cases.Alert.id)
    ).filter(cases.Alert.hostname != None).group_by(cases.Alert.hostname).all())
    
    result = []
    for hostname, event_count, last_seen in endpoint_stats:
        ac = alert_counts.get(hostname, 0)
        
        # Simple risk calculation
        risk_score = min(100, ac * 25 + event_count * 0.1)
        risk_level = "High" if risk_score >= 80 else ("Medium" if risk_score >= 40 else "Low")
        
        result.append({
            "hostname": hostname,
            "eventCount": event_count,
            "alertCount": ac,
            "lastSeen": last_seen.isoformat() if last_seen else None,
            "riskScore": round(risk_score),
            "riskLevel": risk_level
        })
        
    return sorted(result, key=lambda x: (x["lastSeen"] is None, x["lastSeen"]), reverse=True)


@router.get("/{hostname}/profile")
def get_endpoint_profile(hostname: str, db: Session = Depends(get_db)):
    endpoint_events = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.hostname == hostname).order_by(events.NormalizedEvent.timestamp.desc()).limit(100).all()
    endpoint_alerts = db.query(cases.Alert).filter(cases.Alert.hostname == hostname).all()
    
    # Calculate associated users and IPs
    associated_users = set()
    associated_ips = set()
    
    for ev in endpoint_events:
        if ev.username: associated_users.add(ev.username)
        if ev.source_ip: associated_ips.add(ev.source_ip)
        
    for alert in endpoint_alerts:
        if alert.username: associated_users.add(alert.username)
        
    return {
        "hostname": hostname,
        "recent_events": endpoint_events,
        "alerts": endpoint_alerts,
        "associated_users": list(associated_users),
        "associated_ips": list(associated_ips)
    }
