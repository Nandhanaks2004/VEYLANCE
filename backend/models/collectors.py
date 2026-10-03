from sqlalchemy import Column, Integer, String, DateTime, Boolean
from sqlalchemy.sql import func
from backend.core.database import Base

class Collector(Base):
    __tablename__ = "collectors"

    id = Column(String, primary_key=True, index=True)
    hostname = Column(String, index=True)
    api_key_hash = Column(String)
    status = Column(String, default="OFFLINE")
    target_state = Column(String, default="STOPPED") # RUNNING or STOPPED
    last_seen = Column(DateTime, nullable=True)
    last_event = Column(DateTime, nullable=True)
    events_sent = Column(Integer, default=0)
    events_accepted = Column(Integer, default=0)
    events_rejected = Column(Integer, default=0)
    last_error = Column(String, nullable=True)
    os_version = Column(String, nullable=True)
    collector_version = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())
