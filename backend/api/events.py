import json
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta

from backend.core.database import get_db
from backend.models import events
from backend.schemas.events import NormalizedEventSchema
from backend.schemas.cases import AlertSchema
from backend.pipeline.parser import parse_and_normalize_event, ingest_file
from backend.services.detection import run_detection_engine
from backend.services.ioc_extractor import extract_and_enrich_iocs
from backend.realtime.websocket import manager

from fastapi import Header
from backend.core.security import get_current_user
from backend.models.auth import ApplicationUser

router = APIRouter()

@router.post("/upload")
async def upload_events_file(
    file: UploadFile = File(...),
    source_type: str = None,
    db: Session = Depends(get_db)
):
    """
    Upload a log file (JSON, CSV, Sysmon XML/JSON) and parse it into normalized events.
    """
    try:
        content = await file.read()
        text_content = content.decode("utf-8")
        
        # Process the file via parser pipeline
        result = ingest_file(text_content, filename=file.filename, source_type=source_type, db=db)
        
        stats = result.get("stats", {})
        events_ingested = result.get("events", [])
        alerts_generated = result.get("alerts", [])
        
        # Broadcast via WebSocket
        for evt in events_ingested:
            await manager.broadcast({"type": "new_event", "data": evt})
        for alert in alerts_generated:
            await manager.broadcast({"type": "new_alert", "data": alert})
            
        return {"message": "File processed successfully", "stats": stats}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to process file: {str(e)}")

@router.post("/ingest", response_model=NormalizedEventSchema)
async def ingest_event(
    event_data: Dict[str, Any], 
    source: str = "custom", 
    db: Session = Depends(get_db)
):
    """
    Ingest a single security event from a source.
    """
    try:
        norm_event = parse_and_normalize_event(raw_data=event_data, source=source, db=db)
        
        # Run detection engine
        alert = run_detection_engine(event=norm_event, db=db)
        
        # Extract IOCs
        extract_and_enrich_iocs(event=norm_event, db=db)
        
        db.commit()
        db.refresh(norm_event)
        
        # Broadcast via WebSockets
        await manager.broadcast({"type": "new_event", "data": event_data})
        
        if alert:
            db.refresh(alert)
            alert_dict = AlertSchema.model_validate(alert).model_dump(mode="json")
            await manager.broadcast({"type": "new_alert", "data": alert_dict})
            
        return norm_event
    except Exception as e:
        db.rollback()
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("")
def get_events(
    start_time: Optional[str] = None,
    end_time: Optional[str] = None,
    time_preset: Optional[str] = "all", # 15m, 1h, 24h, 7d, all
    query: Optional[str] = None,
    limit: int = 500,
    offset: int = 0,
    event_id: Optional[str] = None,
    event_type: Optional[str] = None,
    user: Optional[str] = None,
    hostname: Optional[str] = None,
    source_ip: Optional[str] = None,
    destination_ip: Optional[str] = None,
    process: Optional[str] = None,
    command_line: Optional[str] = None,
    severity: Optional[str] = None,
    source: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: ApplicationUser = Depends(get_current_user)
):
    """
    Retrieve normalized events.
    """
    q = db.query(events.NormalizedEvent)
    
    # Handle time presets if explicit bounds are not provided
    if time_preset and time_preset != "all" and not (start_time and end_time):
        now = datetime.utcnow()
        q = q.join(events.RawEvent)
        if time_preset == "15m":
            q = q.filter(events.RawEvent.ingestion_timestamp >= now - timedelta(minutes=15))
        elif time_preset == "1h":
            q = q.filter(events.RawEvent.ingestion_timestamp >= now - timedelta(hours=1))
        elif time_preset == "24h":
            q = q.filter(events.RawEvent.ingestion_timestamp >= now - timedelta(hours=24))
        elif time_preset == "7d":
            q = q.filter(events.RawEvent.ingestion_timestamp >= now - timedelta(days=7))
        elif time_preset == "30d":
            q = q.filter(events.RawEvent.ingestion_timestamp >= now - timedelta(days=30))
            
    # Filter by explicit event_timestamp
    if start_time:
        q = q.filter(events.NormalizedEvent.timestamp >= datetime.fromisoformat(start_time.replace("Z", "+00:00")))
    if end_time:
        q = q.filter(events.NormalizedEvent.timestamp <= datetime.fromisoformat(end_time.replace("Z", "+00:00")))
        
    if query:
        search_term = f"%{query}%"
        q = q.filter(
            or_(
                events.NormalizedEvent.username.ilike(search_term),
                events.NormalizedEvent.hostname.ilike(search_term),
                events.NormalizedEvent.source_ip.ilike(search_term),
                events.NormalizedEvent.destination_ip.ilike(search_term),
                events.NormalizedEvent.command_line.ilike(search_term),
                events.NormalizedEvent.process.ilike(search_term),
                events.NormalizedEvent.event_type.ilike(search_term),
                events.NormalizedEvent.event_id.ilike(search_term)
            )
        )
        
    # Structured filters
    if event_id:
        q = q.filter(events.NormalizedEvent.event_id == event_id)
    if event_type:
        q = q.filter(events.NormalizedEvent.event_type == event_type)
    if user:
        q = q.filter(events.NormalizedEvent.username.ilike(f"%{user}%"))
    if hostname:
        q = q.filter(events.NormalizedEvent.hostname.ilike(f"%{hostname}%"))
    if source_ip:
        q = q.filter(events.NormalizedEvent.source_ip == source_ip)
    if destination_ip:
        q = q.filter(events.NormalizedEvent.destination_ip == destination_ip)
    if process:
        q = q.filter(events.NormalizedEvent.process.ilike(f"%{process}%"))
    if command_line:
        q = q.filter(events.NormalizedEvent.command_line.ilike(f"%{command_line}%"))
    if severity:
        q = q.filter(events.NormalizedEvent.severity == severity)
    if source:
        q = q.filter(events.NormalizedEvent.source == source)
        
    events_list = q.order_by(events.NormalizedEvent.timestamp.desc()).offset(offset).limit(limit).all()
    result = []
    for event in events_list:
        result.append({
            "id": event.id,
            "timestamp": event.timestamp.isoformat() if event.timestamp else "",
            "event_type": event.event_type or "system_event",
            "source": event.source or "sysmon",
            "source_ip": event.source_ip or "-",
            "hostname": event.hostname or "-",
            "username": event.username or "-",
            "process": event.process or "-",
            "command_line": event.command_line or event.process or "-",
            "raw_event": event.raw_event_id or ""
        })
    return result

@router.get("/{id}")
def get_event_by_id(id: str, db: Session = Depends(get_db)):
    event = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    raw_event = db.query(events.RawEvent).filter(events.RawEvent.id == event.raw_event_id).first()
    
    result = {
        "id": event.id,
        "timestamp": event.timestamp.isoformat() if event.timestamp else "",
        "event_type": event.event_type or "system_event",
        "source": event.source or "sysmon",
        "source_ip": event.source_ip,
        "destination_ip": event.destination_ip,
        "hostname": event.hostname,
        "username": event.username,
        "process": event.process,
        "command_line": event.command_line,
        "raw_event_id": event.raw_event_id,
        "severity": event.severity,
        "event_id": event.event_id,
        "action": event.action,
        "raw_data": raw_event.raw_data if raw_event else None
    }
    return result
