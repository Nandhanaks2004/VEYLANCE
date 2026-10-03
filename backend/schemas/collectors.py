from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class CollectorSchema(BaseModel):
    id: str
    hostname: str
    status: str
    target_state: str
    last_seen: Optional[datetime] = None
    last_event: Optional[datetime] = None
    events_sent: int
    events_accepted: int
    events_rejected: int
    last_error: Optional[str] = None
    os_version: Optional[str] = None
    collector_version: Optional[str] = None
    created_at: datetime
    computed_status: Optional[str] = None  # NOT_ENROLLED/READY/ONLINE/OFFLINE/STOPPED/ERROR

    class Config:
        from_attributes = True


class CollectorEnrollRequest(BaseModel):
    hostname: str
    os_version: Optional[str] = None
    collector_version: Optional[str] = None

class CollectorEnrollResponse(BaseModel):
    id: str
    api_key: str

class CollectorHeartbeatRequest(BaseModel):
    status: str
    events_sent: int
    events_accepted: int
    events_rejected: int
    last_error: Optional[str] = None

class CollectorHeartbeatResponse(BaseModel):
    action: str # "continue" or "stop"
