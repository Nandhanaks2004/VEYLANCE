from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, text
from typing import List, Dict, Any
from backend.core.database import get_db
from backend.models.cases import Case, Alert
from backend.models.events import NormalizedEvent
from backend.models.iocs import IOC
import re

router = APIRouter()

@router.get("/")
def global_search(q: str = Query(..., min_length=2), db: Session = Depends(get_db)):
    q_str = q.strip()
    q_like = f"%{q_str}%"
    
    results = []

    # Cases
    cases = db.query(Case).filter(Case.id.ilike(q_like)).limit(5).all()
    for c in cases:
        results.append({
            "type": "case",
            "id": c.id,
            "title": c.title,
            "subtitle": f"Status: {c.status} | Priority: {c.priority}",
            "route": f"/cases/{c.id}",
            "exact": c.id.lower() == q_str.lower()
        })
        
    # Alerts
    alerts = db.query(Alert).filter(Alert.id.ilike(q_like)).limit(5).all()
    for a in alerts:
        results.append({
            "type": "alert",
            "id": a.id,
            "title": a.rule_name or "Alert",
            "subtitle": f"Severity: {a.severity} | Status: {a.status}",
            "route": f"/alerts/{a.id}",
            "exact": a.id.lower() == q_str.lower()
        })
        
    # Events
    events = db.query(NormalizedEvent).filter(NormalizedEvent.id.ilike(q_like)).limit(5).all()
    for e in events:
        results.append({
            "type": "event",
            "id": e.id,
            "title": e.event_type,
            "subtitle": f"User: {e.username or '-'} | Host: {e.hostname or '-'}",
            "route": f"/timeline?q={e.id}",
            "exact": e.id.lower() == q_str.lower()
        })
        
    # Users (Distinct usernames)
    users = db.query(NormalizedEvent.username).filter(
        NormalizedEvent.username != None, 
        NormalizedEvent.username.ilike(q_like)
    ).distinct().limit(5).all()
    for (u,) in users:
        results.append({
            "type": "user",
            "id": u,
            "title": u,
            "subtitle": "User Identity",
            "route": f"/users/{u}",
            "exact": u.lower() == q_str.lower()
        })
        
    # Endpoints (Distinct hostnames)
    hosts = db.query(NormalizedEvent.hostname).filter(
        NormalizedEvent.hostname != None, 
        NormalizedEvent.hostname.ilike(q_like)
    ).distinct().limit(5).all()
    for (h,) in hosts:
        results.append({
            "type": "endpoint",
            "id": h,
            "title": h,
            "subtitle": "Host / Endpoint",
            "route": f"/endpoints/{h}",
            "exact": h.lower() == q_str.lower()
        })
        
    # IOCs
    iocs = db.query(IOC).filter(or_(IOC.ioc_value.ilike(q_like), IOC.id.ilike(q_like))).limit(5).all()
    for ioc in iocs:
        results.append({
            "type": "ioc",
            "id": ioc.ioc_value,
            "title": ioc.ioc_value,
            "subtitle": f"Type: {ioc.ioc_type}",
            "route": f"/ti?q={ioc.ioc_value}",
            "exact": ioc.ioc_value.lower() == q_str.lower() or ioc.id.lower() == q_str.lower()
        })

    exact_match_found = any(r["exact"] for r in results)
    
    is_ip = re.match(r"^\d{1,3}(\.\d{1,3}){3}$", q_str)
    looks_like_indicator = is_ip or len(q_str) in [32, 40, 64] or ('.' in q_str and not ' ' in q_str)
    
    if not exact_match_found and looks_like_indicator:
        results.append({
            "type": "indicator",
            "id": q_str,
            "title": q_str,
            "subtitle": "Enrich with Threat Intelligence",
            "route": f"/ti?q={q_str}",
            "exact": False
        })
        
    # Sort results: Exact matches first
    results.sort(key=lambda x: (not x["exact"], x["type"]))
    
    return {
        "query": q_str,
        "results": results
    }
