import uuid
import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.core.database import get_db
from backend.models import cases, events
from backend.schemas.cases import CaseSchema

router = APIRouter()

from pydantic import BaseModel
from typing import Optional

class CreateCaseRequest(BaseModel):
    title: str
    priority: str = "MEDIUM"
    status: str = "INVESTIGATING"
    assigned_analyst: Optional[str] = None
    alert_id: Optional[str] = None

@router.post("", response_model=CaseSchema)
def create_case(req: CreateCaseRequest, db: Session = Depends(get_db)):
    case_id = f"CASE-{uuid.uuid4().hex[:8].upper()}"
    new_case = cases.Case(
        id=case_id,
        title=req.title,
        priority=req.priority,
        status=req.status,
        assigned_analyst=req.assigned_analyst
    )
    db.add(new_case)
    
    # Link alert
    if req.alert_id:
        alert = db.query(cases.Alert).filter(cases.Alert.id == req.alert_id).first()
        if alert:
            alert.case_id = case_id
            alert.status = "ESCALATED"
            
    db.commit()
    db.refresh(new_case)
    return new_case

@router.get("", response_model=List[CaseSchema])
def get_cases(limit: int = 50, db: Session = Depends(get_db)):
    cases_list = db.query(cases.Case).order_by(cases.Case.created_at.desc()).limit(limit).all()
    return cases_list

@router.get("/{case_id}", response_model=CaseSchema)
def get_case(case_id: str, db: Session = Depends(get_db)):
    case = db.query(cases.Case).filter(cases.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return case

@router.get("/{case_id}/timeline")
def get_case_timeline(case_id: str, db: Session = Depends(get_db)):
    case = db.query(cases.Case).filter(cases.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
        
    timeline_events = []
    # Collect events linked to all alerts in this case
    for alert in case.alerts:
        for event_id in alert.related_events:
            ev = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.id == event_id).first()
            if ev and ev not in timeline_events:
                timeline_events.append(ev)
                
    # Sort chronologically
    timeline_events.sort(key=lambda x: x.timestamp)
    return timeline_events

from fastapi import Body
@router.put("/{case_id}/status")
def update_case_status(case_id: str, status: str = Body(..., embed=True), db: Session = Depends(get_db)):
    case = db.query(cases.Case).filter(cases.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    case.status = status
    db.commit()
    db.refresh(case)
    return {"message": "Status updated", "case": CaseSchema.model_validate(case).model_dump(mode="json")}


class UpdateCaseRequest(BaseModel):
    classification_type: Optional[str] = None
    classification_category: Optional[str] = None
    determination: Optional[str] = None
    security_impact: Optional[str] = None
    operational_impact: Optional[str] = None
    data_impact: Optional[str] = None
    containment_state: Optional[str] = None
    eradication_state: Optional[str] = None
    recovery_state: Optional[str] = None
    containment_actions: Optional[list] = None
    eradication_actions: Optional[list] = None
    recovery_actions: Optional[list] = None
    response_plan: Optional[list] = None
    root_cause: Optional[str] = None
    root_cause_explanation: Optional[str] = None
    closure_reason: Optional[str] = None
    recommendations: Optional[list] = None
    lessons_learned: Optional[list] = None
    pending_actions: Optional[list] = None
    status: Optional[str] = None

@router.put("/{case_id}")
def update_case(case_id: str, req: UpdateCaseRequest, db: Session = Depends(get_db)):
    case = db.query(cases.Case).filter(cases.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
        
    for k, v in req.dict(exclude_unset=True).items():
        setattr(case, k, v)
        
    if req.status == "CLOSED" or case.status == "CLOSED":
        if not getattr(case, "closure_timestamp", None):
            case.closure_timestamp = datetime.datetime.utcnow()
        
    db.commit()
    db.refresh(case)
    return case
