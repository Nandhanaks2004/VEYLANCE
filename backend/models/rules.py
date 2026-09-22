from sqlalchemy import Column, String, Boolean, JSON, Integer
from backend.core.database import Base

class DetectionRule(Base):
    __tablename__ = "detection_rules"

    id = Column(String, primary_key=True, index=True) # RULE-001
    name = Column(String)
    description = Column(String)
    severity = Column(String)
    enabled = Column(Boolean, default=True)
    
    # Store rule conditions as JSON (e.g., threshold, window_seconds, event_type)
    conditions = Column(JSON) 
    
    mitre_technique_id = Column(String, nullable=True) # e.g. T1110
