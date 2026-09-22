from sqlalchemy import Column, String, DateTime, JSON, ForeignKey, Integer
from sqlalchemy.sql import func
from backend.core.database import Base
from sqlalchemy.orm import relationship

class RawEvent(Base):
    __tablename__ = "raw_events"

    id = Column(String, primary_key=True, index=True) # e.g. EVT-000001
    source = Column(String, index=True) # wazuh, sysmon, windows_event
    ingestion_timestamp = Column(DateTime(timezone=True), server_default=func.now())
    event_timestamp = Column(DateTime(timezone=True), index=True)
    raw_data = Column(JSON) # Store original raw JSON here

class NormalizedEvent(Base):
    __tablename__ = "normalized_events"

    id = Column(String, primary_key=True, index=True) # Usually same ID as RawEvent
    raw_event_id = Column(String, ForeignKey("raw_events.id"))
    
    timestamp = Column(DateTime(timezone=True), index=True)
    source = Column(String, index=True)
    event_type = Column(String, index=True) # e.g., authentication_failure
    event_id = Column(String, index=True) # e.g., 4625 for windows
    
    username = Column(String, index=True, nullable=True)
    hostname = Column(String, index=True, nullable=True)
    source_ip = Column(String, index=True, nullable=True)
    destination_ip = Column(String, index=True, nullable=True)
    
    process = Column(String, nullable=True)
    parent_process = Column(String, nullable=True)
    command_line = Column(String, nullable=True)
    
    file_name = Column(String, nullable=True)
    file_hash = Column(String, nullable=True)
    domain = Column(String, nullable=True)
    url = Column(String, nullable=True)
    source_port = Column(String, nullable=True)
    destination_port = Column(String, nullable=True)
    
    severity = Column(String, nullable=True)
    
    # Relationship
    raw_event = relationship("RawEvent")
