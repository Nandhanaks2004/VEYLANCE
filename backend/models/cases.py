from sqlalchemy import Column, String, DateTime, Float, ForeignKey, JSON, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from backend.core.database import Base

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(String, primary_key=True, index=True) # ALT-000001
    rule_id = Column(String, index=True)
    rule_name = Column(String, nullable=True)
    severity = Column(String, index=True) # CRITICAL, HIGH, MEDIUM, LOW
    confidence = Column(Float, default=1.0)
    
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    first_seen = Column(DateTime(timezone=True))
    last_seen = Column(DateTime(timezone=True))
    
    username = Column(String, index=True, nullable=True)
    hostname = Column(String, index=True, nullable=True)
    source_ip = Column(String, index=True, nullable=True)
    
    evidence = Column(JSON) # e.g. ["7 failed logins followed by successful login"]
    related_events = Column(JSON) # list of event IDs
    
    status = Column(String, default="NEW", index=True)
    # NEW, ACKNOWLEDGED, INVESTIGATING, ESCALATED, RESOLVED, FALSE_POSITIVE
    assigned_analyst = Column(String, nullable=True)

    case_id = Column(String, ForeignKey("cases.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    notes = relationship("AlertNote", backref="alert", order_by="AlertNote.created_at.desc()")

class AlertNote(Base):
    __tablename__ = "alert_notes"

    id = Column(String, primary_key=True, index=True) # NOTE-000001
    alert_id = Column(String, ForeignKey("alerts.id"), index=True, nullable=False)
    author = Column(String, default="Analyst")
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Case(Base):
    __tablename__ = "cases"

    id = Column(String, primary_key=True, index=True) # INC-2026-0001
    title = Column(String)
    priority = Column(String) # CRITICAL, HIGH, MEDIUM, LOW
    status = Column(String, default="OPEN", index=True) # OPEN, INVESTIGATING, RESOLVED, CLOSED
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    assigned_analyst = Column(String, nullable=True)
    classification_type = Column(String, default="Not Yet Determined")
    classification_category = Column(String)
    determination = Column(String, default="Not Yet Determined")
    security_impact = Column(String, default="Not Yet Determined")
    operational_impact = Column(String, default="Not Yet Determined")
    data_impact = Column(String, default="Not Yet Determined")
    containment_state = Column(String, default="Not Yet Determined")
    eradication_state = Column(String, default="Not Yet Determined")
    recovery_state = Column(String, default="Not Yet Determined")
    
    containment_actions = Column(JSON, default=list)
    eradication_actions = Column(JSON, default=list)
    recovery_actions = Column(JSON, default=list)
    
    response_plan = Column(JSON, default=list)
    
    root_cause = Column(String, default="Not Yet Determined")
    root_cause_explanation = Column(Text)
    closure_reason = Column(String)
    closure_timestamp = Column(DateTime(timezone=True))
    recommendations = Column(JSON, default=list)
    lessons_learned = Column(JSON, default=list)
    pending_actions = Column(JSON, default=list)


    notes = Column(JSON, default=list)
    
    alerts = relationship("Alert", backref="case")
