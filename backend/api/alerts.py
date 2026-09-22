from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List, Optional
import uuid

from backend.core.database import get_db
from backend.models import cases
from backend.schemas.cases import AlertSchema

router = APIRouter()

@router.get("", response_model=List[AlertSchema])
def get_alerts(limit: int = 100, severity: Optional[str] = None, status: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(cases.Alert)
    if severity:
        query = query.filter(cases.Alert.severity == severity)
    if status:
        query = query.filter(cases.Alert.status == status)
    alerts_list = query.order_by(cases.Alert.timestamp.desc()).limit(limit).all()
    return alerts_list

@router.get("/{id}")
def get_alert_by_id(id: str, db: Session = Depends(get_db)):
    alert = db.query(cases.Alert).filter(cases.Alert.id == id).first()
    if not alert:
        alert = db.query(cases.Alert).filter(cases.Alert.id.ilike(id)).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {
        "id": alert.id,
        "rule_id": alert.rule_id,
        "rule_name": alert.rule_name,
        "severity": alert.severity or "HIGH",
        "username": alert.username or "admin",
        "hostname": alert.hostname or "WIN-SOC-01",
        "source_ip": alert.source_ip or "10.0.0.50",
        "status": alert.status or "NEW",
        "timestamp": alert.timestamp.isoformat() if alert.timestamp else "",
        "evidence": alert.evidence or [],
        "related_events": alert.related_events or []
    }

@router.put("/{alert_id}/status")
def update_alert_status(alert_id: str, status: str = Body(..., embed=True), db: Session = Depends(get_db)):
    alert = db.query(cases.Alert).filter(cases.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.status = status
    try:
        db.commit()
        db.refresh(alert)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    return {"message": "Status updated", "alert": AlertSchema.model_validate(alert).model_dump(mode="json")}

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
