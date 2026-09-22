from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class IOCSchema(BaseModel):
    id: str
    ioc_type: str
    ioc_value: str
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    related_events: Optional[List[str]] = []
    related_alerts: Optional[List[str]] = []

    class Config:
        from_attributes = True

class ThreatIntelligenceSchema(BaseModel):
    ioc_value: str
    provider: str
    reputation: str
    confidence: str
    tags: List[str]
    last_checked: datetime

    class Config:
        from_attributes = True
