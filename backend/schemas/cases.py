from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class AlertSchema(BaseModel):
    id: str
    rule_id: Optional[str] = None
    rule_name: Optional[str] = None
    severity: str
    confidence: float
    timestamp: datetime
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    username: Optional[str] = None
    hostname: Optional[str] = None
    source_ip: Optional[str] = None
    evidence: Optional[Any] = None
    related_events: List[str] = []
    status: str
    assigned_analyst: Optional[str] = None
    case_id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class AlertUpdate(BaseModel):
    status: Optional[str] = None
    severity: Optional[str] = None
    assigned_analyst: Optional[str] = None
    case_id: Optional[str] = None

class AlertNoteCreate(BaseModel):
    content: str
    author: str = "Analyst"

class AlertNoteSchema(BaseModel):
    id: str
    alert_id: str
    author: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True

class AlertDetailSchema(AlertSchema):
    related_events_data: List[Dict[str, Any]] = []
    notes: List[AlertNoteSchema] = []
    rule_description: Optional[str] = None
    rule_conditions: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

class CaseSchema(BaseModel):
    id: str
    title: str
    priority: str
    status: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    assigned_analyst: Optional[str] = None
    security_impact: Optional[str] = None
    operational_impact: Optional[str] = None
    data_impact: Optional[str] = None
    alerts: List[AlertSchema] = []

    class Config:
        from_attributes = True
