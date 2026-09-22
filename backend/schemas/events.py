from pydantic import BaseModel
from typing import Optional, Any, Dict
from datetime import datetime

class RawEventSchema(BaseModel):
    source: str
    event_timestamp: datetime
    raw_data: Dict[str, Any]

class NormalizedEventSchema(BaseModel):
    id: str
    raw_event_id: str
    timestamp: datetime
    source: str
    event_type: str
    event_id: str
    username: Optional[str] = None
    hostname: Optional[str] = None
    source_ip: Optional[str] = None
    destination_ip: Optional[str] = None
    process: Optional[str] = None
    parent_process: Optional[str] = None
    command_line: Optional[str] = None
    file_name: Optional[str] = None
    file_hash: Optional[str] = None
    domain: Optional[str] = None
    url: Optional[str] = None
    source_port: Optional[str] = None
    destination_port: Optional[str] = None
    severity: Optional[str] = None

    class Config:
        from_attributes = True
