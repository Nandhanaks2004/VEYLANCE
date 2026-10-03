from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List, Optional
import uuid
from datetime import datetime

from backend.core.database import get_db
from backend.models import cases, events
from backend.schemas.cases import AlertSchema, AlertUpdate, AlertNoteCreate, AlertNoteSchema, AlertDetailSchema

router = APIRouter()

ALLOWED_STATUSES = {'NEW', 'ACKNOWLEDGED', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'FALSE_POSITIVE'}
ALLOWED_SEVERITIES = {'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'}

@router.get("", response_model=List[AlertSchema])
def get_alerts(
    limit: int = 100,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    rule_id: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(cases.Alert)
    if severity:
        query = query.filter(cases.Alert.severity == severity)
    if status:
        query = query.filter(cases.Alert.status == status)
    if rule_id:
        query = query.filter(cases.Alert.rule_id == rule_id)
    alerts_list = query.order_by(cases.Alert.timestamp.desc()).limit(limit).all()
    return alerts_list

@router.get("/{id}", response_model=AlertDetailSchema)
def get_alert_by_id(id: str, db: Session = Depends(get_db)):
    alert = db.query(cases.Alert).filter(cases.Alert.id == id).first()
    if not alert:
        alert = db.query(cases.Alert).filter(cases.Alert.id.ilike(id)).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    # Resolve related events to full event data
    related_events_data = []
    if alert.related_events:
        for event_id in alert.related_events:
            ev = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.id == event_id).first()
            if ev:
                related_events_data.append({
                    "id": ev.id,
                    "timestamp": ev.timestamp.isoformat() if ev.timestamp else "",
                    "event_type": ev.event_type or "system_event",
                    "source": ev.source or "unknown",
                    "source_ip": ev.source_ip or "-",
                    "hostname": ev.hostname or "-",
                    "username": ev.username or "-",
                    "process": ev.process or "-",
                    "command_line": ev.command_line or ev.process or "-",
                    "raw_event": ev.raw_event_id or ""
                })
    
    alert.related_events_data = related_events_data
    if alert.confidence is None:
        alert.confidence = 1.0
    
    if alert.first_seen is None:
        alert.first_seen = alert.timestamp
    
    if alert.last_seen is None:
        alert.last_seen = alert.timestamp
        
    # Fetch rule details for explanation
    from backend.models.rules import DetectionRule
    rule = db.query(DetectionRule).filter(DetectionRule.id == alert.rule_id).first()
    if rule:
        setattr(alert, 'rule_description', rule.description)
        setattr(alert, 'rule_conditions', rule.conditions)
    else:
        setattr(alert, 'rule_description', None)
        setattr(alert, 'rule_conditions', None)

    return alert

@router.patch("/{alert_id}")
def patch_alert(alert_id: str, update: AlertUpdate, db: Session = Depends(get_db)):
    """Partial update of alert fields: status, severity, assigned_analyst."""
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    if update.status is not None:
        if update.status not in ALLOWED_STATUSES:
            raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(ALLOWED_STATUSES)}")
        alert.status = update.status
    if update.severity is not None:
        if update.severity not in ALLOWED_SEVERITIES:
            raise HTTPException(status_code=422, detail=f"Invalid severity. Allowed: {', '.join(ALLOWED_SEVERITIES)}")
        alert.severity = update.severity
    if update.assigned_analyst is not None:
        alert.assigned_analyst = update.assigned_analyst
    if update.case_id is not None:
        # Check if case exists
        case = db.query(cases.Case).filter(cases.Case.id == update.case_id).first()
        if not case:
            raise HTTPException(status_code=404, detail="Case not found")
        alert.case_id = update.case_id
        if alert.status not in ['RESOLVED', 'FALSE_POSITIVE']:
            alert.status = 'ESCALATED'

    try:
        db.commit()
        db.refresh(alert)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    return {"message": "Alert updated", "alert": AlertSchema.model_validate(alert).model_dump(mode="json")}

@router.put("/{alert_id}/status")
def update_alert_status(alert_id: str, status: str = Body(..., embed=True), db: Session = Depends(get_db)):
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if status not in ALLOWED_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(ALLOWED_STATUSES)}")
    alert.status = status
    try:
        db.commit()
        db.refresh(alert)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    return {"message": "Status updated", "alert": AlertSchema.model_validate(alert).model_dump(mode="json")}

@router.post("/{alert_id}/notes", response_model=AlertNoteSchema)
def add_alert_note(alert_id: str, note: AlertNoteCreate, db: Session = Depends(get_db)):
    """Add an analyst note to an alert."""
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    note_id = f"NOTE-{uuid.uuid4().hex[:8].upper()}"
    new_note = cases.AlertNote(
        id=note_id,
        alert_id=alert_id,
        author=note.author,
        content=note.content
    )
    db.add(new_note)
    try:
        db.commit()
        db.refresh(new_note)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    return new_note

@router.get("/{alert_id}/notes", response_model=List[AlertNoteSchema])
def get_alert_notes(alert_id: str, db: Session = Depends(get_db)):
    """Get all notes for an alert."""
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert.notes or []

@router.post("/{alert_id}/escalate")
def escalate_alert_to_case(alert_id: str, db: Session = Depends(get_db)):
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    case_id = f"CASE-{uuid.uuid4().hex[:8].upper()}"
    new_case = cases.Case(
        id=case_id,
        title=f"Escalated: {alert.rule_name or alert.rule_id}",
        priority=alert.severity,
        status="OPEN"
    )
    db.add(new_case)
    
    alert.status = "ESCALATED"
    alert.case_id = case_id
    try:
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    
    return {"message": "Alert escalated to case", "case_id": case_id}

