from sqlalchemy import Column, String, DateTime, JSON
from sqlalchemy.sql import func
from backend.core.database import Base

class IOC(Base):
    __tablename__ = "iocs"

    id = Column(String, primary_key=True, index=True) # IOC-000001
    ioc_type = Column(String, index=True) # ip, domain, url, hash, email
    ioc_value = Column(String, index=True, unique=True)
    
    first_seen = Column(DateTime(timezone=True), server_default=func.now())
    last_seen = Column(DateTime(timezone=True), onupdate=func.now())
    
    related_events = Column(JSON, default=list) # List of event IDs
    related_alerts = Column(JSON, default=list) # List of alert IDs
    
class ThreatIntelligence(Base):
    __tablename__ = "threat_intelligence"

    ioc_value = Column(String, primary_key=True, index=True)
    provider = Column(String) # internal, virustotal, abuseipdb
    reputation = Column(String) # malicious, suspicious, unknown, benign
    confidence = Column(String) # high, medium, low
    tags = Column(JSON, default=list)
    last_checked = Column(DateTime(timezone=True), server_default=func.now())
